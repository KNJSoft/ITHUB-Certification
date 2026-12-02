import logging
import sys
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
from django.core.files.base import ContentFile

logger = logging.getLogger(__name__)



ASSETS_DIR = Path(__file__).resolve().parent / 'assets'
LOGO_PATH = ASSETS_DIR / 'ithub_logo.png'
GLOBE_PATH = ASSETS_DIR / 'ithub_globe.png'

FRENCH_MONTHS = (
    'JANVIER', 'FÉVRIER', 'MARS', 'AVRIL', 'MAI', 'JUIN',
    'JUILLET', 'AOÛT', 'SEPTEMBRE', 'OCTOBRE', 'NOVEMBRE', 'DÉCEMBRE',
)

# Palette alignée sur la charte IT HUB Certification
GRADIENT_LEFT = (2, 5, 18)        # #020512
GRADIENT_RIGHT = (29, 34, 136)    # #1d2288
PANEL_DARK = (5, 10, 36)          # #050a24
TEAL_ACCENT = (16, 185, 166)      # #10b9a6
TEAL_DARK = (12, 70, 84)          # #0c4654
WHITE_PRIMARY = (248, 250, 252)   # #f8fafc
SLATE_LIGHT = (203, 213, 225)     # #cbd5e1
SLATE_MUTED = (148, 163, 184)     # #94a3b8
DATE_BLUE = (79, 110, 247)        # #4f6ef7
STAMP_BG = (10, 18, 54)           # #0a1236
STAMP_BORDER = (30, 58, 138)      # #1e3a8a


def _find_font_file(candidates: tuple[str, ...]) -> str | None:
    for candidate in candidates:
        if Path(candidate).exists():
            return candidate
    return None


def _resolve_fonts():
    bold = _find_font_file((
        '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
        '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
        '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
        '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
        'C:/Windows/Fonts/arialbd.ttf',
    ))
    regular = _find_font_file((
        '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',
        '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
        '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
        '/System/Library/Fonts/Supplemental/Arial.ttf',
        'C:/Windows/Fonts/arial.ttf',
    ))
    italic = _find_font_file((
        '/usr/share/fonts/truetype/noto/NotoSerifDisplay-Italic.ttf',
        '/usr/share/fonts/truetype/noto/NotoSerif-Italic.ttf',
        '/usr/share/fonts/truetype/liberation/LiberationSans-Italic.ttf',
        '/usr/share/fonts/truetype/dejavu/DejaVuSans-Oblique.ttf',
        '/System/Library/Fonts/Supplemental/Arial Italic.ttf',
        'C:/Windows/Fonts/ariali.ttf',
    ))
    return {'bold': bold, 'regular': regular, 'italic': italic or regular}


def _load_pil_font(path: str | None, size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    if path:
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            pass
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def _format_french_date(dt) -> str:
    month_name = FRENCH_MONTHS[dt.month - 1]
    return f"{dt.day:02d} {month_name} {dt.year}"


def _wrap_text_pil(draw: ImageDraw.ImageDraw, text: str, font, max_width: int, max_lines: int = 2) -> list[str]:
    words = text.split()
    if not words:
        return ['']
    lines: list[str] = []
    current = words[0]
    for word in words[1:]:
        candidate = f"{current} {word}"
        bbox = draw.textbbox((0, 0), candidate, font=font)
        if (bbox[2] - bbox[0]) <= max_width:
            current = candidate
        else:
            lines.append(current)
            current = word
            if len(lines) == max_lines - 1:
                continue
    lines.append(current)
    if len(lines) > max_lines:
        lines = lines[:max_lines - 1] + [' '.join(lines[max_lines - 1:])]
        while len(lines[-1]) > 4:
            bbox = draw.textbbox((0, 0), lines[-1] + '…', font=font)
            if (bbox[2] - bbox[0]) <= max_width:
                lines[-1] = lines[-1] + '…'
                break
            lines[-1] = lines[-1].rsplit(' ', 1)[0] if ' ' in lines[-1] else lines[-1][:-1]
    return lines


def _wrap_text_pdf(pdf: canvas.Canvas, text: str, font_name: str, font_size: int, max_width: int, max_lines: int = 2) -> list[str]:
    words = text.split()
    if not words:
        return ['']
    lines: list[str] = []
    current = words[0]
    for word in words[1:]:
        candidate = f"{current} {word}"
        if pdf.stringWidth(candidate, font_name, font_size) <= max_width:
            current = candidate
        else:
            lines.append(current)
            current = word
    lines.append(current)
    if len(lines) > max_lines:
        lines = lines[:max_lines - 1] + [' '.join(lines[max_lines - 1:])]
        while len(lines[-1]) > 4 and pdf.stringWidth(lines[-1] + '…', font_name, font_size) > max_width:
            lines[-1] = lines[-1].rsplit(' ', 1)[0] if ' ' in lines[-1] else lines[-1][:-1]
        lines[-1] = lines[-1] + '…'
    return lines


def _get_certificate_context(certification):
    from .models import Attempt

    user_name = f"{certification.user.first_name} {certification.user.last_name}".strip()
    if not user_name:
        user_name = certification.user.email

    quiz_title = (certification.quiz.title or '').strip()
    trainer_name = (certification.quiz.trainer_name or '').strip() or 'Équipe IT HUB'
    latest_attempt = (
        Attempt.objects
        .filter(user=certification.user, quiz=certification.quiz)
        .order_by('-attempt_date')
        .first()
    )
    score = latest_attempt.score if latest_attempt else None
    date_label = _format_french_date(certification.obtained_date)
    cert_code = str(certification.id).split('-')[0].upper()

    return {
        'user_name': user_name,
        'quiz_title': quiz_title,
        'trainer_name': trainer_name,
        'score': score,
        'date_label': date_label,
        'cert_code': cert_code,
        'verification_url': _build_verification_url(certification),
    }


def _build_verification_url(certification) -> str:
    from django.conf import settings
    base_url = getattr(settings, 'FRONTEND_URL', 'https://ithub-certification.vercel.app').rstrip('/')
    return f"{base_url}/verify/{certification.id}"


def _import_qrcode_module():
    try:
        import qrcode
        return qrcode
    except ImportError:
        pass

    candidate_roots = [
        Path.home() / '.virtualenvs',
        Path(sys.prefix).parent,
        Path(__file__).resolve().parent.parent / 'venv',
        Path(__file__).resolve().parent.parent / '.venv',
    ]
    for root in candidate_roots:
        if not root.exists():
            continue
        for site_dir in root.glob('**/site-packages'):
            site_str = str(site_dir)
            if site_str not in sys.path:
                sys.path.append(site_str)
            try:
                import qrcode
                return qrcode
            except ImportError:
                continue
    return None


def _render_qr_matrix(matrix: list[list[bool]], box_size: int = 10) -> Image.Image:
    dim = len(matrix)
    img_size = dim * box_size
    qr_img = Image.new('RGBA', (img_size, img_size), (*WHITE_PRIMARY, 255))
    draw = ImageDraw.Draw(qr_img)
    fill = (*PANEL_DARK, 255)
    for r, row in enumerate(matrix):
        y0 = r * box_size
        y1 = y0 + box_size - 1
        for c, is_dark in enumerate(row):
            if is_dark:
                x0 = c * box_size
                x1 = x0 + box_size - 1
                draw.rectangle([x0, y0, x1, y1], fill=fill)
    return qr_img


def _generate_qr_image(url: str, box_size: int = 10) -> Image.Image | None:
    qrcode = _import_qrcode_module()
    if qrcode is not None:
        try:
            qr = qrcode.QRCode(
                version=None,
                error_correction=qrcode.constants.ERROR_CORRECT_M,
                box_size=box_size,
                border=2,
            )
            qr.add_data(url)
            qr.make(fit=True)
            matrix = qr.get_matrix()
            return _render_qr_matrix(matrix, box_size=box_size)
        except Exception:
            logger.exception('Échec de génération du QR via le paquet qrcode, bascule sur le générateur de secours.')

    try:
        from .qr_fallback import build_qr_matrix
        matrix = build_qr_matrix(url, border=2)
        return _render_qr_matrix(matrix, box_size=box_size)
    except Exception:
        logger.exception('Échec de génération du QR de secours.')
        return None



def _draw_top_right_shapes_pil(canvas_img: Image.Image, right_x: int, top_y: int, size: int) -> None:
    """Dessine les deux quarts de cercle géométriques en haut à droite avec anti-aliasing."""
    scale = 4
    w = size * 2 * scale
    h = size * scale
    overlay = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)

    s = size * scale
    # Quart de cercle gauche (teal vif, ancré en haut à gauche)
    odraw.pieslice([-s, -s, s, s], start=0, end=90, fill=(*TEAL_ACCENT, 255))
    # Quart de cercle droit (teal foncé, ancré en bas à gauche du second bloc)
    odraw.pieslice([0, 0, 2 * s, 2 * s], start=270, end=360, fill=(*TEAL_DARK, 255))

    smooth = overlay.resize((size * 2, size), Image.Resampling.LANCZOS)
    canvas_img.alpha_composite(smooth, (right_x - size * 2, top_y))


def generate_certification_png(certification):
    """
    Génère une attestation PNG pour une certification donnée avec le design officiel IT HUB.
    """
    width, height = 1400, 990
    split_x = int(width * 0.74)  # 1036px
    margin_x = 95

    img = Image.new('RGBA', (width, height), (*PANEL_DARK, 255))
    draw = ImageDraw.Draw(img)

    # Dégradé horizontal sur le panneau gauche (0 -> split_x)
    for x in range(split_x):
        t = x / max(split_x - 1, 1)
        r = int(GRADIENT_LEFT[0] + (GRADIENT_RIGHT[0] - GRADIENT_LEFT[0]) * t)
        g = int(GRADIENT_LEFT[1] + (GRADIENT_RIGHT[1] - GRADIENT_LEFT[1]) * t)
        b = int(GRADIENT_LEFT[2] + (GRADIENT_RIGHT[2] - GRADIENT_LEFT[2]) * t)
        draw.line([(x, 0), (x, height)], fill=(r, g, b, 255))

    # Ligne de séparation très subtile entre panneau gauche et colonne droite
    draw.line([(split_x, 0), (split_x, height)], fill=(24, 38, 110, 110), width=1)

    # Grand globe IT HUB en filigrane à cheval sur la séparation droite
    if GLOBE_PATH.exists():
        globe = Image.open(GLOBE_PATH).convert('RGBA')
        target_h = 470
        target_w = int(globe.width * (target_h / globe.height))
        globe = globe.resize((target_w, target_h), Image.Resampling.LANCZOS)
        r_ch, g_ch, b_ch, a_ch = globe.split()
        a_ch = a_ch.point(lambda px: int(px * 0.88))
        globe = Image.merge('RGBA', (r_ch, g_ch, b_ch, a_ch))
        globe_x = split_x - int(target_w * 0.52)
        globe_y = int(height * 0.49 - target_h / 2)
        img.alpha_composite(globe, (globe_x, globe_y))

    # Logo ITHUB seul en haut à gauche
    if LOGO_PATH.exists():
        logo = Image.open(LOGO_PATH).convert('RGBA')
        logo_h = 92
        logo_w = int(logo.width * (logo_h / logo.height))
        logo = logo.resize((logo_w, logo_h), Image.Resampling.LANCZOS)
        img.alpha_composite(logo, (margin_x, 48))

    # Formes géométriques en haut à droite
    _draw_top_right_shapes_pil(img, right_x=width - 55, top_y=48, size=116)

    draw = ImageDraw.Draw(img)
    fonts = _resolve_fonts()
    ctx = _get_certificate_context(certification)

    title_font = _load_pil_font(fonts['bold'], 64)
    label_font = _load_pil_font(fonts['regular'], 26)
    quiz_font = _load_pil_font(fonts['bold'], 32)
    score_font = _load_pil_font(fonts['bold'], 20)
    trainer_font = _load_pil_font(fonts['regular'], 22)
    date_font = _load_pil_font(fonts['bold'], 18)
    stamp_title_font = _load_pil_font(fonts['bold'], 13)
    stamp_id_font = _load_pil_font(fonts['bold'], 16)

    # Ajustement automatique de la taille du nom selon sa longueur
    name_size = 52
    max_text_width = split_x - margin_x - 300  # Garde de la marge avant le globe
    name_font = _load_pil_font(fonts['italic'], name_size)
    while name_size > 30:
        bbox = draw.textbbox((0, 0), ctx['user_name'], font=name_font)
        if (bbox[2] - bbox[0]) <= max_text_width:
            break
        name_size -= 2
        name_font = _load_pil_font(fonts['italic'], name_size)

    # Titre principal
    draw.text((margin_x, 195), 'Certificat de', fill=(*TEAL_ACCENT, 255), font=title_font)
    draw.text((margin_x, 265), 'réussite', fill=(*TEAL_ACCENT, 255), font=title_font)

    # "Délivré à"
    draw.text((margin_x, 375), 'Délivré à', fill=(*WHITE_PRIMARY, 255), font=label_font)

    # Nom du bénéficiaire + ligne teal dessous
    draw.text((margin_x, 432), ctx['user_name'], fill=(*WHITE_PRIMARY, 255), font=name_font)
    name_line_w = min(max_text_width, 520)
    draw.line([(margin_x, 508), (margin_x + name_line_w, 508)], fill=(*TEAL_ACCENT, 255), width=3)

    # Mention du quiz et score
    draw.text((margin_x, 538), 'Pour avoir réussi la certification', fill=(*SLATE_LIGHT, 255), font=label_font)

    quiz_lines = _wrap_text_pil(draw, ctx['quiz_title'].upper(), quiz_font, max_width=max_text_width, max_lines=2)
    quiz_y = 582
    for line in quiz_lines:
        draw.text((margin_x, quiz_y), line, fill=(*TEAL_ACCENT, 255), font=quiz_font)
        quiz_y += 40

    if ctx['score'] is not None:
        draw.text(
            (margin_x, quiz_y + 10),
            f"Score obtenu : {ctx['score']}%",
            fill=(*SLATE_MUTED, 255),
            font=score_font,
        )

    # Zone de signature et formateur
    sig_line_y = 815
    sig_line_w = 400
    sig_font = _load_pil_font(fonts['italic'], 36)
    draw.text((margin_x + 12, sig_line_y - 54), ctx['trainer_name'], fill=(*WHITE_PRIMARY, 230), font=sig_font)
    draw.line([(margin_x, sig_line_y), (margin_x + sig_line_w, sig_line_y)], fill=(*TEAL_ACCENT, 255), width=3)
    draw.text((margin_x, sig_line_y + 16), f"{ctx['trainer_name']}, Formateur", fill=(*SLATE_LIGHT, 255), font=trainer_font)

    # Date en bas à droite du panneau bleu
    date_bbox = draw.textbbox((0, 0), ctx['date_label'], font=date_font)
    date_w = date_bbox[2] - date_bbox[0]
    draw.text((split_x - 36 - date_w, height - 56), ctx['date_label'], fill=(*DATE_BLUE, 255), font=date_font)

    # QR code officiel de vérification (ou cartouche d'identification si qrcode indisponible)
    qr_img = _generate_qr_image(ctx['verification_url'], box_size=10)
    if qr_img is not None:
        card_w, card_h = 196, 224
        card_x = split_x + (width - split_x - card_w) // 2
        card_y = height - 266
        draw.rounded_rectangle(
            [card_x, card_y, card_x + card_w, card_y + card_h],
            radius=14,
            fill=(*WHITE_PRIMARY, 255),
            outline=(*TEAL_ACCENT, 255),
            width=2,
        )
        qr_size = 160
        qr_resized = qr_img.resize((qr_size, qr_size), Image.Resampling.NEAREST)
        qr_x = card_x + (card_w - qr_size) // 2
        qr_y = card_y + 14
        img.alpha_composite(qr_resized, (qr_x, qr_y))
        draw = ImageDraw.Draw(img)

        lbl_id = f"ID : {ctx['cert_code']}"
        b_id = draw.textbbox((0, 0), lbl_id, font=stamp_title_font)
        draw.text(
            (card_x + (card_w - (b_id[2] - b_id[0])) // 2, card_y + card_h - 32),
            lbl_id,
            fill=(*PANEL_DARK, 255),
            font=stamp_title_font,
        )
    else:
        stamp_w, stamp_h = 220, 74
        stamp_x = split_x + (width - split_x - stamp_w) // 2
        stamp_y = height - 118
        draw.rounded_rectangle(
            [stamp_x, stamp_y, stamp_x + stamp_w, stamp_y + stamp_h],
            radius=12,
            fill=(*STAMP_BG, 255),
            outline=(*STAMP_BORDER, 255),
            width=2,
        )
        draw.line([(stamp_x + 18, stamp_y + 1), (stamp_x + stamp_w - 18, stamp_y + 1)], fill=(*TEAL_ACCENT, 255), width=2)

        lbl1 = 'ATTESTATION OFFICIELLE'
        b1 = draw.textbbox((0, 0), lbl1, font=stamp_title_font)
        draw.text((stamp_x + (stamp_w - (b1[2] - b1[0])) // 2, stamp_y + 16), lbl1, fill=(*TEAL_ACCENT, 255), font=stamp_title_font)

        lbl2 = f"ID : {ctx['cert_code']}"
        b2 = draw.textbbox((0, 0), lbl2, font=stamp_id_font)
        draw.text((stamp_x + (stamp_w - (b2[2] - b2[0])) // 2, stamp_y + 39), lbl2, fill=(*WHITE_PRIMARY, 255), font=stamp_id_font)

    final_img = img.convert('RGB')
    img_bytes = BytesIO()
    final_img.save(img_bytes, format='PNG', optimize=True)
    img_bytes.seek(0)

    filename = f"certification_{certification.id}.png"
    certification.png_file.save(filename, ContentFile(img_bytes.read()), save=True)
    return certification.png_file


def _register_pdf_fonts():
    fonts = _resolve_fonts()
    mapping = {'bold': 'Helvetica-Bold', 'regular': 'Helvetica', 'italic': 'Helvetica-Oblique'}

    font_specs = (
        ('bold', 'ITHUB-Bold', fonts['bold']),
        ('regular', 'ITHUB-Regular', fonts['regular']),
        ('italic', 'ITHUB-Italic', fonts['italic']),
    )
    for key, alias, path in font_specs:
        if path:
            try:
                if alias not in pdfmetrics.getRegisteredFontNames():
                    pdfmetrics.registerFont(TTFont(alias, path))
                mapping[key] = alias
            except Exception:
                pass
    return mapping


def _rgb01(rgb: tuple[int, int, int]) -> tuple[float, float, float]:
    return (rgb[0] / 255.0, rgb[1] / 255.0, rgb[2] / 255.0)


def generate_certification_pdf(certification):
    """
    Génère une attestation PDF vectorielle alignée sur le design officiel IT HUB.
    """
    width, height = 1400, 990
    split_x = int(width * 0.74)
    margin_x = 95

    buffer = BytesIO()
    p = canvas.Canvas(buffer, pagesize=(width, height))

    # Panneau droit sombre
    p.setFillColorRGB(*_rgb01(PANEL_DARK))
    p.rect(0, 0, width, height, fill=1, stroke=0)

    # Dégradé horizontal sur le panneau gauche (bandes vectorielles fines)
    steps = 220
    step_w = split_x / steps
    for i in range(steps):
        t = i / max(steps - 1, 1)
        r = (GRADIENT_LEFT[0] + (GRADIENT_RIGHT[0] - GRADIENT_LEFT[0]) * t) / 255.0
        g = (GRADIENT_LEFT[1] + (GRADIENT_RIGHT[1] - GRADIENT_LEFT[1]) * t) / 255.0
        b = (GRADIENT_LEFT[2] + (GRADIENT_RIGHT[2] - GRADIENT_LEFT[2]) * t) / 255.0
        p.setFillColorRGB(r, g, b)
        p.rect(i * step_w, 0, step_w + 1, height, fill=1, stroke=0)

    # Grand globe IT HUB en filigrane à cheval sur la séparation droite
    if GLOBE_PATH.exists():
        with Image.open(GLOBE_PATH) as globe_im:
            target_h = 470
            target_w = int(globe_im.width * (target_h / globe_im.height))
        globe_x = split_x - int(target_w * 0.52)
        globe_y = height - int(height * 0.49 + target_h / 2)
        p.saveState()
        p.setFillAlpha(0.88)
        p.drawImage(str(GLOBE_PATH), globe_x, globe_y, width=target_w, height=target_h, mask='auto')
        p.restoreState()

    # Logo ITHUB seul en haut à gauche
    if LOGO_PATH.exists():
        with Image.open(LOGO_PATH) as logo_im:
            logo_h = 92
            logo_w = int(logo_im.width * (logo_h / logo_im.height))
        p.drawImage(str(LOGO_PATH), margin_x, height - 48 - logo_h, width=logo_w, height=logo_h, mask='auto')

    # Formes géométriques en haut à droite
    shape_s = 116
    shape_right = width - 55
    shape_top = height - 48
    # Quart de cercle gauche (teal vif)
    x_left_center = shape_right - 2 * shape_s
    p.setFillColorRGB(*_rgb01(TEAL_ACCENT))
    p.wedge(
        x_left_center - shape_s,
        shape_top - shape_s,
        x_left_center + shape_s,
        shape_top + shape_s,
        270,
        90,
        stroke=0,
        fill=1,
    )
    # Quart de cercle droit (teal foncé)
    x_right_center = shape_right - shape_s
    y_bottom_center = shape_top - shape_s
    p.setFillColorRGB(*_rgb01(TEAL_DARK))
    p.wedge(
        x_right_center - shape_s,
        y_bottom_center - shape_s,
        x_right_center + shape_s,
        y_bottom_center + shape_s,
        0,
        90,
        stroke=0,
        fill=1,
    )

    pdf_fonts = _register_pdf_fonts()
    ctx = _get_certificate_context(certification)
    max_text_width = split_x - margin_x - 300

    # Titre principal
    p.setFillColorRGB(*_rgb01(TEAL_ACCENT))
    p.setFont(pdf_fonts['bold'], 64)
    p.drawString(margin_x, height - 245, 'Certificat de')
    p.drawString(margin_x, height - 315, 'réussite')

    # "Délivré à"
    p.setFillColorRGB(*_rgb01(WHITE_PRIMARY))
    p.setFont(pdf_fonts['regular'], 26)
    p.drawString(margin_x, height - 398, 'Délivré à')

    # Nom du bénéficiaire
    name_size = 52
    while name_size > 30 and p.stringWidth(ctx['user_name'], pdf_fonts['italic'], name_size) > max_text_width:
        name_size -= 2
    p.setFillColorRGB(*_rgb01(WHITE_PRIMARY))
    p.setFont(pdf_fonts['italic'], name_size)
    p.drawString(margin_x, height - 478, ctx['user_name'])

    name_line_w = min(max_text_width, 520)
    p.setStrokeColorRGB(*_rgb01(TEAL_ACCENT))
    p.setLineWidth(3)
    p.line(margin_x, height - 508, margin_x + name_line_w, height - 508)

    # Mention du quiz et score
    p.setFillColorRGB(*_rgb01(SLATE_LIGHT))
    p.setFont(pdf_fonts['regular'], 26)
    p.drawString(margin_x, height - 562, 'Pour avoir réussi la certification')

    quiz_lines = _wrap_text_pdf(p, ctx['quiz_title'].upper(), pdf_fonts['bold'], 32, max_text_width, max_lines=2)
    p.setFillColorRGB(*_rgb01(TEAL_ACCENT))
    p.setFont(pdf_fonts['bold'], 32)
    quiz_y_top = 608
    for line in quiz_lines:
        p.drawString(margin_x, height - quiz_y_top, line)
        quiz_y_top += 40

    if ctx['score'] is not None:
        p.setFillColorRGB(*_rgb01(SLATE_MUTED))
        p.setFont(pdf_fonts['bold'], 20)
        p.drawString(margin_x, height - (quiz_y_top + 12), f"Score obtenu : {ctx['score']}%")

    # Zone de signature et formateur
    sig_line_y = height - 815
    sig_line_w = 400
    p.setFillColorRGB(*_rgb01(WHITE_PRIMARY))
    p.setFont(pdf_fonts['italic'], 36)
    p.drawString(margin_x + 12, sig_line_y + 22, ctx['trainer_name'])

    p.setStrokeColorRGB(*_rgb01(TEAL_ACCENT))
    p.setLineWidth(3)
    p.line(margin_x, sig_line_y, margin_x + sig_line_w, sig_line_y)

    p.setFillColorRGB(*_rgb01(SLATE_LIGHT))
    p.setFont(pdf_fonts['regular'], 22)
    p.drawString(margin_x, sig_line_y - 34, f"{ctx['trainer_name']}, Formateur")

    # Date en bas à droite du panneau bleu
    p.setFillColorRGB(*_rgb01(DATE_BLUE))
    p.setFont(pdf_fonts['bold'], 18)
    date_w = p.stringWidth(ctx['date_label'], pdf_fonts['bold'], 18)
    p.drawString(split_x - 36 - date_w, 42, ctx['date_label'])

    # QR code officiel de vérification (ou cartouche d'identification si qrcode indisponible)
    qr_img = _generate_qr_image(ctx['verification_url'], box_size=10)
    if qr_img is not None:
        card_w, card_h = 196, 224
        card_x = split_x + (width - split_x - card_w) // 2
        card_y = 42
        p.setFillColorRGB(*_rgb01(WHITE_PRIMARY))
        p.setStrokeColorRGB(*_rgb01(TEAL_ACCENT))
        p.setLineWidth(2)
        p.roundRect(card_x, card_y, card_w, card_h, 14, stroke=1, fill=1)

        qr_buf = BytesIO()
        qr_img.convert('RGB').save(qr_buf, format='PNG')
        qr_buf.seek(0)
        qr_size = 160
        qr_x = card_x + (card_w - qr_size) // 2
        qr_y = card_y + card_h - 14 - qr_size
        p.drawImage(ImageReader(qr_buf), qr_x, qr_y, width=qr_size, height=qr_size)

        p.setFillColorRGB(*_rgb01(PANEL_DARK))
        p.setFont(pdf_fonts['bold'], 13)
        p.drawCentredString(card_x + card_w / 2, card_y + 16, f"ID : {ctx['cert_code']}")
    else:
        stamp_w, stamp_h = 220, 74
        stamp_x = split_x + (width - split_x - stamp_w) // 2
        stamp_y = 44
        p.setFillColorRGB(*_rgb01(STAMP_BG))
        p.setStrokeColorRGB(*_rgb01(STAMP_BORDER))
        p.setLineWidth(2)
        p.roundRect(stamp_x, stamp_y, stamp_w, stamp_h, 12, stroke=1, fill=1)

        p.setStrokeColorRGB(*_rgb01(TEAL_ACCENT))
        p.setLineWidth(2)
        p.line(stamp_x + 18, stamp_y + stamp_h - 1, stamp_x + stamp_w - 18, stamp_y + stamp_h - 1)

        p.setFillColorRGB(*_rgb01(TEAL_ACCENT))
        p.setFont(pdf_fonts['bold'], 13)
        p.drawCentredString(stamp_x + stamp_w / 2, stamp_y + stamp_h - 28, 'ATTESTATION OFFICIELLE')

        p.setFillColorRGB(*_rgb01(WHITE_PRIMARY))
        p.setFont(pdf_fonts['bold'], 16)
        p.drawCentredString(stamp_x + stamp_w / 2, stamp_y + 18, f"ID : {ctx['cert_code']}")

    p.save()

    pdf_bytes = buffer.getvalue()
    buffer.close()

    filename = f"certification_{certification.id}.pdf"
    certification.pdf_file.save(filename, ContentFile(pdf_bytes), save=True)
    return certification.pdf_file


def generate_certification_files(certification):
    """
    Génère les fichiers PNG et PDF pour une certification.
    """
    try:
        generate_certification_png(certification)
        generate_certification_pdf(certification)
        return True
    except Exception as e:
        logger.exception("Erreur lors de la génération des fichiers de certification %s: %s", certification.id, e)
        return False
