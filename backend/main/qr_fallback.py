"""
Générateur QR Code ISO/IEC 18004 en pur Python (zéro dépendance externe).
Utilisé comme solution de secours fiable lorsque le paquet `qrcode` n'est pas
disponible dans le worker WSGI, garantissant qu'aucun certificat ne soit généré
sans QR code de vérification.
"""

from __future__ import annotations

# Capacités en mode Byte (correction d'erreurs Niveau M, versions 1 à 10)
# (version, total_codewords, ec_per_block, g1_blocks, g1_data_cw, g2_blocks, g2_data_cw, alignment_positions)
_VERSION_SPECS_M = (
    (1, 26, 10, 1, 16, 0, 0, ()),
    (2, 44, 16, 1, 28, 0, 0, (6, 18)),
    (3, 70, 26, 1, 44, 0, 0, (6, 22)),
    (4, 100, 18, 2, 32, 0, 0, (6, 26)),
    (5, 134, 24, 2, 43, 0, 0, (6, 30)),
    (6, 172, 16, 4, 27, 0, 0, (6, 34)),
    (7, 196, 18, 4, 31, 0, 0, (6, 22, 38)),
    (8, 242, 22, 2, 38, 2, 39, (6, 24, 42)),
    (9, 292, 22, 3, 36, 2, 37, (6, 26, 46)),
    (10, 346, 26, 4, 43, 1, 44, (6, 28, 50)),
)

# Tables GF(256) avec polynôme primitif 0x11D
_GF_EXP = [0] * 512
_GF_LOG = [0] * 256
_x = 1
for _i in range(255):
    _GF_EXP[_i] = _x
    _GF_LOG[_x] = _i
    _x <<= 1
    if _x & 0x100:
        _x ^= 0x11D
for _i in range(255, 512):
    _GF_EXP[_i] = _GF_EXP[_i - 255]


def _gf_mul(a: int, b: int) -> int:
    if a == 0 or b == 0:
        return 0
    return _GF_EXP[_GF_LOG[a] + _GF_LOG[b]]


def _rs_generator_poly(degree: int) -> list[int]:
    poly = [1]
    for i in range(degree):
        root = _GF_EXP[i]
        next_poly = [0] * (len(poly) + 1)
        for j, coef in enumerate(poly):
            next_poly[j] ^= coef
            next_poly[j + 1] ^= _gf_mul(coef, root)
        poly = next_poly
    return poly


def _rs_compute_remainder(data: list[int], ec_count: int) -> list[int]:
    gen = _rs_generator_poly(ec_count)
    buf = list(data) + [0] * ec_count
    for i in range(len(data)):
        coef = buf[i]
        if coef != 0:
            for j in range(1, len(gen)):
                buf[i + j] ^= _gf_mul(gen[j], coef)
    return buf[len(data):]


def _append_bits(bits: list[int], value: int, length: int) -> None:
    for shift in range(length - 1, -1, -1):
        bits.append((value >> shift) & 1)


def _select_version_spec(payload_len: int):
    for spec in _VERSION_SPECS_M:
        version, _, _, g1_b, g1_d, g2_b, g2_d, _ = spec
        total_data_cw = g1_b * g1_d + g2_b * g2_d
        header_bits = 4 + (8 if version <= 9 else 16)
        if header_bits + payload_len * 8 <= total_data_cw * 8:
            return spec
    raise ValueError('Données trop longues pour le générateur QR de secours (max 213 octets).')


def _encode_codewords(payload: bytes) -> tuple[int, tuple[int, ...], list[int]]:
    spec = _select_version_spec(len(payload))
    version, _, ec_per_block, g1_b, g1_d, g2_b, g2_d, align_pos = spec
    total_data_cw = g1_b * g1_d + g2_b * g2_d

    bits: list[int] = []
    _append_bits(bits, 0b0100, 4)  # Mode Byte
    _append_bits(bits, len(payload), 8 if version <= 9 else 16)
    for byte in payload:
        _append_bits(bits, byte, 8)

    max_data_bits = total_data_cw * 8
    terminator_len = min(4, max_data_bits - len(bits))
    bits.extend([0] * terminator_len)
    while len(bits) % 8 != 0:
        bits.append(0)

    data_cw: list[int] = []
    for i in range(0, len(bits), 8):
        val = 0
        for b in bits[i:i + 8]:
            val = (val << 1) | b
        data_cw.append(val)

    pad_bytes = (0xEC, 0x11)
    pad_idx = 0
    while len(data_cw) < total_data_cw:
        data_cw.append(pad_bytes[pad_idx % 2])
        pad_idx += 1

    # Découpage en blocs et calcul Reed-Solomon
    data_blocks: list[list[int]] = []
    ec_blocks: list[list[int]] = []
    offset = 0
    for count, block_len in ((g1_b, g1_d), (g2_b, g2_d)):
        for _ in range(count):
            blk = data_cw[offset:offset + block_len]
            offset += block_len
            data_blocks.append(blk)
            ec_blocks.append(_rs_compute_remainder(blk, ec_per_block))

    # Entrelacement des mots de données puis des mots de correction
    interleaved: list[int] = []
    max_data_len = max(len(b) for b in data_blocks)
    for col in range(max_data_len):
        for blk in data_blocks:
            if col < len(blk):
                interleaved.append(blk[col])
    for col in range(ec_per_block):
        for ec in ec_blocks:
            interleaved.append(ec[col])

    return version, align_pos, interleaved


def _place_finder_and_separator(modules: list[list[bool]], is_func: list[list[bool]], row: int, col: int) -> None:
    size = len(modules)
    for r in range(-1, 8):
        for c in range(-1, 8):
            rr, cc = row + r, col + c
            if 0 <= rr < size and 0 <= cc < size:
                dist = max(abs(r - 3), abs(c - 3))
                dark = dist in (0, 1, 3)
                modules[rr][cc] = dark
                is_func[rr][cc] = True


def _place_alignment(modules: list[list[bool]], is_func: list[list[bool]], center_r: int, center_c: int) -> None:
    for r in range(-2, 3):
        for c in range(-2, 3):
            dist = max(abs(r), abs(c))
            modules[center_r + r][center_c + c] = dist in (0, 2)
            is_func[center_r + r][center_c + c] = True


def _build_base_matrix(version: int, align_pos: tuple[int, ...]) -> tuple[list[list[bool]], list[list[bool]]]:
    size = version * 4 + 17
    modules = [[False] * size for _ in range(size)]
    is_func = [[False] * size for _ in range(size)]

    # Motifs de recherche aux trois coins
    _place_finder_and_separator(modules, is_func, 0, 0)
    _place_finder_and_separator(modules, is_func, 0, size - 7)
    _place_finder_and_separator(modules, is_func, size - 7, 0)

    # Motifs d'alignement
    for r in align_pos:
        for c in align_pos:
            if (r == 6 and c == 6) or (r == 6 and c == size - 7) or (r == size - 7 and c == 6):
                continue
            _place_alignment(modules, is_func, r, c)

    # Bandes de synchronisation
    for i in range(8, size - 8):
        dark = (i % 2 == 0)
        if not is_func[6][i]:
            modules[6][i] = dark
            is_func[6][i] = True
        if not is_func[i][6]:
            modules[i][6] = dark
            is_func[i][6] = True

    # Module sombre obligatoire
    modules[size - 8][8] = True
    is_func[size - 8][8] = True

    # Réservation format info
    for i in range(9):
        if i != 6:
            is_func[8][i] = True
            is_func[i][8] = True
    for i in range(8):
        is_func[8][size - 1 - i] = True
        if i < 7:
            is_func[size - 1 - i][8] = True

    # Information de version (versions >= 7)
    if version >= 7:
        rem = version
        for _ in range(12):
            rem = (rem << 1) ^ ((rem >> 11) * 0x1F25)
        bits = (version << 12) | rem
        for i in range(18):
            bit = bool((bits >> i) & 1)
            r = size - 11 + (i % 3)
            c = i // 3
            modules[r][c] = bit
            is_func[r][c] = True
            modules[c][r] = bit
            is_func[c][r] = True

    return modules, is_func


def _place_data_bits(modules: list[list[bool]], is_func: list[list[bool]], codewords: list[int]) -> None:
    size = len(modules)
    bit_stream: list[bool] = []
    for cw in codewords:
        for shift in range(7, -1, -1):
            bit_stream.append(bool((cw >> shift) & 1))

    bit_idx = 0
    upward = True
    col = size - 1
    while col > 0:
        if col == 6:
            col -= 1
        rows = range(size - 1, -1, -1) if upward else range(size)
        for row in rows:
            for dc in (0, -1):
                c = col + dc
                if not is_func[row][c]:
                    if bit_idx < len(bit_stream):
                        modules[row][c] = bit_stream[bit_idx]
                        bit_idx += 1
                    else:
                        modules[row][c] = False
        upward = not upward
        col -= 2


def _mask_condition(mask: int, r: int, c: int) -> bool:
    if mask == 0:
        return (r + c) % 2 == 0
    if mask == 1:
        return r % 2 == 0
    if mask == 2:
        return c % 3 == 0
    if mask == 3:
        return (r + c) % 3 == 0
    if mask == 4:
        return (r // 2 + c // 3) % 2 == 0
    if mask == 5:
        return ((r * c) % 2 + (r * c) % 3) == 0
    if mask == 6:
        return (((r * c) % 2) + ((r * c) % 3)) % 2 == 0
    return (((r + c) % 2) + ((r * c) % 3)) % 2 == 0


def _apply_format_info(modules: list[list[bool]], mask: int) -> None:
    # ECC Level M = 00 -> data = (0b00 << 3) | mask
    data = mask
    rem = data
    for _ in range(10):
        rem = (rem << 1) ^ ((rem >> 9) * 0x537)
    bits = ((data << 10) | rem) ^ 0x5412

    size = len(modules)
    for i in range(6):
        modules[8][i] = bool((bits >> i) & 1)
    modules[8][7] = bool((bits >> 6) & 1)
    modules[8][8] = bool((bits >> 7) & 1)
    modules[7][8] = bool((bits >> 8) & 1)
    for i in range(9, 15):
        modules[14 - i][8] = bool((bits >> i) & 1)

    for i in range(8):
        modules[8][size - 1 - i] = bool((bits >> i) & 1)
    for i in range(8, 15):
        modules[size - 15 + i][8] = bool((bits >> i) & 1)
    modules[size - 8][8] = True


def _penalty_score(modules: list[list[bool]]) -> int:
    size = len(modules)
    penalty = 0

    # Règle 1: 5+ modules identiques consécutifs en ligne/colonne
    for r in range(size):
        run_color = modules[r][0]
        run_len = 1
        for c in range(1, size):
            if modules[r][c] == run_color:
                run_len += 1
            else:
                if run_len >= 5:
                    penalty += 3 + (run_len - 5)
                run_color = modules[r][c]
                run_len = 1
        if run_len >= 5:
            penalty += 3 + (run_len - 5)

    for c in range(size):
        run_color = modules[0][c]
        run_len = 1
        for r in range(1, size):
            if modules[r][c] == run_color:
                run_len += 1
            else:
                if run_len >= 5:
                    penalty += 3 + (run_len - 5)
                run_color = modules[r][c]
                run_len = 1
        if run_len >= 5:
            penalty += 3 + (run_len - 5)

    # Règle 2: Blocs 2x2 de même couleur
    for r in range(size - 1):
        for c in range(size - 1):
            v = modules[r][c]
            if modules[r][c + 1] == v and modules[r + 1][c] == v and modules[r + 1][c + 1] == v:
                penalty += 3

    # Règle 3: Motifs 1:1:3:1:1
    pattern_a = (True, False, True, True, True, False, True, False, False, False, False)
    pattern_b = (False, False, False, False, True, False, True, True, True, False, True)
    for r in range(size):
        row = modules[r]
        for c in range(size - 10):
            seg = tuple(row[c:c + 11])
            if seg == pattern_a or seg == pattern_b:
                penalty += 40
    for c in range(size):
        for r in range(size - 10):
            seg = tuple(modules[r + k][c] for k in range(11))
            if seg == pattern_a or seg == pattern_b:
                penalty += 40

    # Règle 4: Proportion de modules sombres proche de 50%
    dark_count = sum(1 for row in modules for val in row if val)
    total = size * size
    pct = (dark_count * 100) // total
    prev5 = abs(pct - (pct % 5) - 50) // 5
    next5 = abs(pct + (5 - (pct % 5)) - 50) // 5
    penalty += min(prev5, next5) * 10

    return penalty


def build_qr_matrix(text: str, border: int = 2) -> list[list[bool]]:
    """Construit une matrice booléenne QR (True = module sombre) avec bordure."""
    payload = text.encode('utf-8')
    version, align_pos, codewords = _encode_codewords(payload)
    base, is_func = _build_base_matrix(version, align_pos)
    _place_data_bits(base, is_func, codewords)

    size = len(base)
    best_matrix: list[list[bool]] | None = None
    best_score = 10**9

    for mask in range(8):
        cand = [
            [
                base[r][c] ^ (_mask_condition(mask, r, c) if not is_func[r][c] else False)
                for c in range(size)
            ]
            for r in range(size)
        ]
        _apply_format_info(cand, mask)
        score = _penalty_score(cand)
        if score < best_score:
            best_score = score
            best_matrix = cand

    assert best_matrix is not None
    if border <= 0:
        return best_matrix

    full_size = size + 2 * border
    padded = [[False] * full_size for _ in range(full_size)]
    for r in range(size):
        for c in range(size):
            padded[r + border][c + border] = best_matrix[r][c]
    return padded
