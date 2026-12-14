"""Dalla foto del mockup alle sagome del corpo, una volta sola.

Alice (11/12): «voglio queste figure al posto degli omini». Le figure sono
dentro `15-specializzazione.png`, un PNG 1360x768: i muscoli sono PIXEL, non
forme. Questo script li trasforma in pezzi usabili dalla pagina:

  comune/sagoma/<vista>-corpo.png            il corpo con i muscoli SPENTI
                                             (il rosa portato al grigio-blu)
  comune/sagoma/<vista>-<distretto>-fuoco.png  i pixel rosa di quel distretto,
                                             con l'ombra della foto
  comune/sagoma/<vista>-<distretto>-cand.png   gli stessi pixel, nel verde

Le tre immagini condividono lo stesso ritaglio, quindi si sovrappongono a
coordinate identiche: il corpo sta sotto, i distretti accesi si appoggiano
sopra. Nessun colore nuovo: il verde e' --verde (#7BE0A8) del tema.

Il ritaglio lo sceglie lo script misurando il corpo (soglia sul fondo), non a
occhio: se un giorno cambia la foto, i numeri cambiano da soli.
"""
import json

import numpy as np
import cv2
from PIL import Image

SRC = "workspace/barbell-diva/mockup-16/15-specializzazione.png"  # solo documentazione
FOTO = "mockup-16/15-specializzazione.png"
USCITA = "comune/sagoma"
VERDE = (0x7B, 0xE0, 0xA8)   # --verde   · in linea con la media
ROSA = (0xFF, 0x4F, 0xA3)    # --pink    · sopra la media
GIALLO = (0xFF, 0xE0, 0x66)  # --giallo  · sotto la media

# I tre stati di un distretto sono le tre fasce di volume (Alice, 14/12:
# «rosa quelli che hanno più volume, verdi chi sta nel mezzo e giallini chi ne
# ha di meno»). Il nome dello stato e' quello della fascia, cosi' la pagina non
# deve tradurre niente.
STATI = (("sopra", ROSA), ("linea", VERDE), ("sotto", GIALLO))

# Dove sta ogni distretto DENTRO la figura, in coordinate locali al ritaglio.
# Non sono i confini anatomici: sono il taglio fra due muscoli che nella foto
# sono gia' separati da una linea scura. Il numero che conta (le serie) non
# passa da qui: qui si decide solo quale pezzo di rosa si accende.
DISTRETTI = {
    "fronte": {
        "pettorali":    [(58, 84, 97, 154), (95, 84, 134, 154)],
        "spalle":       [(34, 80, 62, 172), (130, 80, 158, 172)],
        "quadricipiti": [(46, 212, 92, 344), (100, 212, 146, 344)],
    },
    "retro": {
        "centro schiena": [(93, 58, 109, 192)],
        "dorsali":        [(30, 64, 95, 192), (107, 64, 165, 192)],
        "glutei":         [(60, 188, 96, 238), (98, 188, 134, 238)],
        "polpacci":       [(50, 300, 83, 415), (111, 300, 144, 415)],
    },
}

# PASSO 101 — i distretti che nella foto NON erano rosa: il corpo li ha
# disegnati (sono muscoli come gli altri), ma senza colore addosso. Per loro non
# c'e' un rosa da ritagliare: c'e' la forma anatomica, e si prende quella,
# dentro il corpo e fuori dai pezzi gia' colorati. Femorali e addominali
# vengono bene; bicipiti e tricipiti no — nel disegno il deltoide copre tutto
# il braccio, e un ritaglio del bicipite resterebbe una fascia intorno al
# braccio: non e' credibile, quindi non si accende (resta la riga).
POLIGONI = {
    "fronte": {
        "addominali": [((80, 146), (96, 144), (116, 146), (115, 178), (113, 198), (106, 216), (91, 216), (83, 198), (81, 178))],
    },
    "retro": {
        "femorali": [
            ((52, 234), (94, 230), (93, 278), (85, 300), (58, 298), (50, 268)),
            ((103, 230), (145, 234), (147, 268), (139, 298), (112, 300), (104, 278)),
        ],
    },
}

# Quanto il rosa si abbassa diventando «muscolo spento»: due toni del corpo,
# non due colori nuovi.
GRIGIO_SCURO = np.array([0x1E, 0x1C, 0x2E], dtype=np.float64)
GRIGIO_CHIARO = np.array([0x55, 0x51, 0x74], dtype=np.float64)


def ritagli(a):
    """Le due figure, misurate: il fondo della card e' #0D101D."""
    bg = np.array([13, 16, 29], dtype=np.int16)
    maschera = (np.abs(a.astype(np.int16) - bg).max(axis=2) > 25).astype(np.uint8) * 255
    maschera = cv2.morphologyEx(maschera, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    contorni, _ = cv2.findContours(maschera, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    riquadri = []
    for c in contorni:
        x, y, w, h = cv2.boundingRect(c)
        zona = cv2.contourArea(c)
        # una figura e' alta e stretta; le righe di testo della pagina no
        if zona > 15000 and h > w * 1.8:
            riquadri.append((zona, (x, y, w, h)))
    riquadri.sort(reverse=True)
    riquadri = [r for _, r in riquadri[:2]]
    riquadri.sort()
    if len(riquadri) != 2:
        raise SystemExit("attese due figure, trovate %d" % len(riquadri))
    (x0, y0, w0, h0), (x1, y1, w1, h1) = riquadri
    # 4 px di margine: le ombre dei piedi arrivano oltre il contorno
    return {
        "fronte": (x0 - 4, y0 - 4, x0 + w0 + 4, y0 + h0 + 6),
        "retro": (x1 - 4, y1 - 4, x1 + w1 + 4, y1 + h1 + 6),
    }


def corpoPieno(sub):
    """Il corpo senza i buchi delle pieghe: le linee scure fra un muscolo e
    l'altro non devono tagliare a meta' un distretto che si ritaglia."""
    bg = np.array([13, 16, 29], dtype=np.int16)
    m = (np.abs(sub.astype(np.int16) - bg).max(axis=2) > 18).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    h, w = m.shape
    ff = m.copy()
    maschera = np.zeros((h + 2, w + 2), np.uint8)
    cv2.floodFill(ff, maschera, (0, 0), 255)
    return cv2.bitwise_or(m, cv2.bitwise_not(ff))


def mascheraPoligoni(sub, rosaMask, poligoni, pieghe=False):
    """Il pezzo di un distretto senza rosa: dentro il poligono, dentro il corpo,
    fuori dai pezzi gia' colorati. `pieghe` decide se la linea scura fra due
    muscoli resta fuori dal colore: per gli addominali si' (i blocchi sono
    blocchi anche nel disegno), per i femorali no — li' la piega taglierebbe la
    coscia in schegge che non vogliono dire niente."""
    corpo = corpoPieno(sub)
    sel = np.zeros(sub.shape[:2], np.uint8)
    for punti in poligoni:
        cv2.fillPoly(sel, [np.array(punti, np.int32)], 1)
    fuoriRosa = cv2.dilate(rosaMask, np.ones((3, 3), np.uint8))
    m = (((sel > 0) & (corpo > 0) & (fuoriRosa == 0))).astype(np.uint8) * 255
    if pieghe:
        tono = cv2.cvtColor(sub.astype(np.uint8), cv2.COLOR_RGB2GRAY)
        piega = (tono < 34).astype(np.uint8) * 255
        m = cv2.bitwise_and(m, cv2.bitwise_not(piega))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    m = cv2.erode(m, np.ones((2, 2), np.uint8))
    return m


def rosa(sub):
    """Il rosa dei muscoli accesi, stretto: e' quello che diventa il distretto."""
    r, g, b = sub[:, :, 0].astype(np.int16), sub[:, :, 1].astype(np.int16), sub[:, :, 2].astype(np.int16)
    m = ((r - g > 45) & (r - b > 20) & (r > 90) & (b < 200)).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    # via i puntini isolati: sulla foto il bordo del rosa e' punteggiato e da
    # soli, accesi, si vedono come un filo di perline intorno al muscolo
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    pulito = np.zeros_like(m)
    for i in range(1, n):
        if st[i][4] >= 12:
            pulito[lab == i] = 255
    return pulito


def rosaLargo(sub):
    """Tutto cio' che e' rosa, anche l'ombra sul bordo: serve solo a SPEGNERE il
    muscolo nel corpo. Se resta fuori, il corpo spento tiene un filo rosa."""
    r = sub[:, :, 0].astype(np.int16)
    g = sub[:, :, 1].astype(np.int16)
    b = sub[:, :, 2].astype(np.int16)
    # basta «piu' rosso che blu»: il corpo e' blu-grigio, quindi qui non si
    # prende niente che non sia un muscolo acceso o il suo bordo
    m = ((r - b > 8) & (r - g > 6) & (r > 35)).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    return m


def spenti(sub, m):
    """Il corpo senza i muscoli accesi: il rosa diventa grigio-blu, l'ombra resta."""
    fuori = sub.astype(np.float64).copy()
    if not m.any():
        return fuori
    dentro = m > 0
    tono = cv2.cvtColor(sub.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float64)
    lo = np.percentile(tono[dentro], 5)
    hi = np.percentile(tono[dentro], 95)
    t = np.clip((tono - lo) / max(hi - lo, 1e-6), 0, 1)
    # il muscolo spento e' piu' scuro del suo tono fotografico: si stringe in alto
    t = t ** 1.35
    grigio = GRIGIO_SCURO[None, None, :] * (1 - t[:, :, None]) + GRIGIO_CHIARO[None, None, :] * t[:, :, None]
    # bordo morbido: 1 px di sfumatura, se no si vede il ritaglio
    bordoSfumato = cv2.GaussianBlur(m, (3, 3), 0).astype(np.float64) / 255.0
    alfa = bordoSfumato[:, :, None]
    misto = fuori * (1 - alfa) + grigio * alfa
    # passata dura sull'ultimo filo di rosa: la sfumatura lascia una filigrana
    # rosa che sul fondo scuro si vede come un puntino
    r = sub[:, :, 0].astype(np.int16)
    g = sub[:, :, 1].astype(np.int16)
    b = sub[:, :, 2].astype(np.int16)
    resto = ((r - b > 14) & (r - g > 10))[:, :, None]
    return np.where(resto, grigio, misto)


def tinta(sub, m, base):
    """Il muscolo acceso, col tono del tema: la foto da' solo la luce e l'ombra
    (le fibre), il colore e' il token. Cosi' il bordo non porta con se' il
    rosa della foto e i due stati usano gli stessi due colori di sempre."""
    fuori = sub.astype(np.float64).copy()
    if not m.any():
        return fuori
    dentro = m > 0
    tono = cv2.cvtColor(sub.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float64) / 255.0
    lo = np.percentile(tono[dentro], 4)
    hi = np.percentile(tono[dentro], 97)
    t = np.clip((tono - lo) / max(hi - lo, 1e-6), 0, 1)
    b = np.array(base, dtype=np.float64)
    colore = (b * 0.30)[None, None, :] * (1 - t[:, :, None]) + (np.clip(b * 1.10, 0, 255))[None, None, :] * t[:, :, None]
    alfa = (m > 0)[:, :, None].astype(np.float64)
    return fuori * (1 - alfa) + colore * alfa


def verdeDi(sub, m):
    """Gli stessi pixel col tono della foto, ma nel verde del tema."""
    fuori = sub.astype(np.float64).copy()
    if not m.any():
        return fuori
    dentro = m > 0
    tono = cv2.cvtColor(sub.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float64) / 255.0
    lo = np.percentile(tono[dentro], 5)
    hi = np.percentile(tono[dentro], 95)
    t = np.clip((tono - lo) / max(hi - lo, 1e-6), 0, 1)
    base = np.array(VERDE, dtype=np.float64)
    scuro = base * 0.32
    colore = scuro[None, None, :] * (1 - t[:, :, None]) + base[None, None, :] * t[:, :, None]
    alfa = (m > 0)[:, :, None].astype(np.float64)
    return fuori * (1 - alfa) + colore * alfa


def con_alfa(rgb, m):
    """RGBA per PIL: il bordo del muscolo si stringe di 1 px, se no resta il
    filo giallastro che la foto ha intorno al rosa (antialiasing)."""
    stretto = cv2.erode(m, np.ones((2, 2), np.uint8))
    if not stretto.any():
        stretto = m
    # bordo ammorbidito: un pixel di sfumatura, se no il muscolo ha il contorno
    # a scalini quando la pagina lo ingrandisce
    morbido = cv2.GaussianBlur(stretto, (3, 3), 0.8).astype(np.float64) / 255.0
    alfa = np.clip((morbido - 0.18) * 1.9, 0, 1)
    out = np.zeros((rgb.shape[0], rgb.shape[1], 4), dtype=np.uint8)
    out[:, :, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    out[:, :, 3] = (alfa * 255).astype(np.uint8)
    return out


def main():
    import os
    os.makedirs(USCITA, exist_ok=True)
    a = np.array(Image.open(FOTO).convert("RGB"))
    tagli = ritagli(a)
    indice = {}
    for vista, (x0, y0, x1, y1) in tagli.items():
        sub = a[y0:y1, x0:x1]
        m = rosa(sub)
        Image.fromarray(np.clip(spenti(sub, rosaLargo(sub)), 0, 255).astype(np.uint8)).save(
            "%s/%s-corpo.png" % (USCITA, vista), optimize=True)
        indice[vista] = {"larghezza": int(sub.shape[1]), "altezza": int(sub.shape[0]), "distretti": {}}
        preso = np.zeros_like(m)
        dipinti = dict(DISTRETTI.get(vista, {}))
        ritagliati = dict(POLIGONI.get(vista, {}))
        for nome in list(dipinti) + list(ritagliati):
            if nome in ritagliati:
                pezzo = mascheraPoligoni(sub, m, ritagliati[nome], nome == "addominali")
            else:
                sel = np.zeros_like(m)
                for (rx0, ry0, rx1, ry1) in dipinti[nome]:
                    sel[ry0:ry1, rx0:rx1] = 255
                # un pixel appartiene a un distretto solo: il primo che lo prende
                pezzo = cv2.bitwise_and(m, cv2.bitwise_and(sel, cv2.bitwise_not(preso)))
                preso = cv2.bitwise_or(preso, pezzo)
            # una scheggia di 3 pixel accanto al muscolo vicino si vede come una
            # riga colorata che non vuol dire niente: via tutto cio' che e' piccolo
            n2, l2, s2, _ = cv2.connectedComponentsWithStats(pezzo, connectivity=8)
            solo = np.zeros_like(pezzo)
            for i in range(1, n2):
                if s2[i][4] >= 45:
                    solo[l2 == i] = 255
            pezzo = solo
            if not pezzo.any():
                raise SystemExit("%s/%s: nessun pixel nel ritaglio" % (vista, nome))
            base = nome.replace(" ", "-")
            bx, by, bw, bh = cv2.boundingRect(pezzo)
            for stato, colore in STATI:
                img = Image.fromarray(con_alfa(tinta(sub, pezzo, colore), pezzo), "RGBA")
                img = img.crop((bx, by, bx + bw, by + bh)).quantize(
                    colors=128, method=Image.FASTOCTREE, dither=Image.NONE)
                img.save("%s/%s-%s-%s.png" % (USCITA, vista, base, stato), optimize=True)
            px = int((pezzo > 0).sum())
            indice[vista]["distretti"][nome] = {"pixel": px, "x": int(bx), "y": int(by),
                                               "larghezza": int(bw), "altezza": int(bh)}
    with open("%s/indice.json" % USCITA, "w") as f:
        json.dump(indice, f, ensure_ascii=False, indent=1)
    print(json.dumps({k: {"w": v["larghezza"], "h": v["altezza"],
                          "distretti": list(v["distretti"])} for k, v in indice.items()},
                     ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
