#!/usr/bin/env python3
"""Extrae cifras oficiales de salarios TIC (INE y Eurostat) a src/data/market/oficiales-es.json.

Uso:  python3 -I scripts/extraer-oficiales.py

Solo biblioteca estándar. Hace DOS peticiones (una a cada API) con una pausa entre
ellas. Si la fuente devuelve un valor distinto de lo esperado, el script falla en
lugar de inventar: las cifras que no existen quedan a null.
"""
import json
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path

SALIDA = Path(__file__).resolve().parent.parent / "src" / "data" / "market" / "oficiales-es.json"
PAUSA = 5  # segundos entre peticiones
UA = "folio-doctor-extraer-oficiales/1.0 (datos abiertos; uso no intensivo)"

# --- INE ---------------------------------------------------------------
# Encuesta Cuatrienal de Estructura Salarial (operación 121), año 2022.
# Tabla 36830: medias y percentiles por sexo y grupos/subgrupos principales CNO-11.
INE_TABLA = 36830
INE_URL_API = f"https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/{INE_TABLA}?nult=1"
INE_URL_TABLA = f"https://www.ine.es/jaxiT3/Tabla.htm?t={INE_TABLA}"
INE_TIC = "Profesionales de las tecnologías de la información"
INE_TIC_TECNICOS = "Técnicos de las tecnologías de la información y las comunicaciones (TIC)"
INE_TODAS = "Todas las ocupaciones"

# --- Eurostat ----------------------------------------------------------
# Structure of Earnings Survey 2022. earn_ses22_49: ganancia media anual por sexo,
# ocupación (ISCO-08 a 1 dígito) y actividad económica. No hay ISCO 25 en las tablas
# públicas, por eso se usa Profesionales (OC2) dentro de NACE J (Información y comunicaciones).
EUROSTAT_DATASET = "earn_ses22_49"
EUROSTAT_URL_API = (
    "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
    f"{EUROSTAT_DATASET}?lang=EN&sex=T&indic_se=ERN&unit=EUR&format=JSON"
)
EUROSTAT_URL_TABLA = f"https://ec.europa.eu/eurostat/databrowser/view/{EUROSTAT_DATASET}/default/table"
AGREGADOS = {"EU27_2020", "EA20", "EA19"}


def descargar(url):
    peticion = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(peticion, timeout=90) as r:
        return json.load(r)


def extraer_ine():
    datos = descargar(INE_URL_API)
    # Series por nombre: "Total Nacional. Dato base. <sexo>. <ocupación>. <estadístico>. "
    tabla = {}
    anios = set()
    for serie in datos:
        partes = serie["Nombre"].strip().rstrip(".").split(". ")
        if len(partes) < 5:
            continue
        sexo, estadistico = partes[2], partes[-1]
        ocupacion = ". ".join(partes[3:-1])
        if not serie["Data"]:
            continue
        punto = serie["Data"][-1]
        anios.add(punto["Anyo"])
        tabla[(sexo, ocupacion, estadistico)] = punto["Valor"]
    if len(anios) != 1:
        sys.exit(f"INE: años inesperados {anios}")
    anio = anios.pop()

    def valor(sexo, ocupacion, estadistico):
        v = tabla.get((sexo, ocupacion, estadistico))
        # El INE marca con signo negativo las cifras poco fiables: no se aceptan.
        return round(v, 2) if v is not None and v > 0 else None

    def bloque(ocupacion, sexo="Ambos sexos"):
        return {
            "mean": valor(sexo, ocupacion, "Media"),
            "p10": valor(sexo, ocupacion, "Percentil 10"),
            "q1": valor(sexo, ocupacion, "Cuartil inferior"),
            "median": valor(sexo, ocupacion, "Mediana"),
            "q3": valor(sexo, ocupacion, "Cuartil superior"),
            "p90": valor(sexo, ocupacion, "Percentil 90"),
        }

    tic = bloque(INE_TIC)
    todas = bloque(INE_TODAS)
    if tic["mean"] is None or todas["mean"] is None:
        sys.exit("INE: no se encontraron las series esperadas (¿cambió el nombre?)")
    return {
        "source": "INE · Encuesta Cuatrienal de Estructura Salarial (EAES), ganancia bruta anual por trabajador, Total Nacional, CNO-11",
        "url": INE_URL_TABLA,
        "table": str(INE_TABLA),
        "license": "Creative Commons Reconocimiento 4.0 (CC BY 4.0); citar «Elaboración propia con datos extraídos del sitio web del INE: www.ine.es»",
        "licenseUrl": "https://www.ine.es/dyngs/AYU/index.htm?cid=125",
        "year": anio,
        "occupation": INE_TIC,
        "annualMean": tic["mean"],
        "annualMedian": tic["median"],
        "allOccupations": {"annualMean": todas["mean"], "annualMedian": todas["median"]},
        "extra": {
            "unit": "EUR brutos anuales por trabajador (dato base, Total Nacional)",
            "note": "Valores negativos del INE (poca fiabilidad muestral) se dejan a null.",
            "ticDistribution": tic,
            "allOccupationsDistribution": todas,
            "ticBySex": {"hombres": bloque(INE_TIC, "Hombres"), "mujeres": bloque(INE_TIC, "Mujeres")},
            "ticTechnicians": {"occupation": INE_TIC_TECNICOS, **bloque(INE_TIC_TECNICOS)},
        },
    }


def extraer_eurostat():
    datos = descargar(EUROSTAT_URL_API)
    ids, tam = datos["id"], datos["size"]
    posiciones = {k: list(datos["dimension"][k]["category"]["index"]) for k in ids}
    etiquetas_geo = datos["dimension"]["geo"]["category"]["label"]
    anio = int(posiciones["time"][0])

    def valor(geo, isco, nace, tamano):
        filtros = {"geo": geo, "isco08": isco, "nace_r2": nace, "sizeclas": tamano}
        idx = 0
        for k, s in zip(ids, tam):
            v = filtros.get(k, posiciones[k][0])
            idx = idx * s + posiciones[k].index(v)
        return datos["value"].get(str(idx))  # None si no hay dato

    # Se elige GE10 (empresas de 10+ empleados): es la única con dato para la UE-27.
    def serie(isco, nace, tamano="GE10"):
        return {g: valor(g, isco, nace, tamano) for g in posiciones["geo"]}

    prof_j = serie("OC2", "J")
    todas_j = serie("TOTAL", "J")
    paises = sorted(
        ([g, etiquetas_geo[g], prof_j[g]] for g in posiciones["geo"] if g not in AGREGADOS and prof_j[g] is not None),
        key=lambda x: -x[2],
    )
    return {
        "source": "Eurostat · Structure of Earnings Survey 2022 (SES), ganancia media anual por sexo, ocupación y actividad económica",
        "url": EUROSTAT_URL_TABLA,
        "dataset": EUROSTAT_DATASET,
        "filters": (
            "sex=T (ambos sexos); indic_se=ERN (ganancia bruta); unit=EUR; isco08=OC2 (Professionals); "
            "nace_r2=J (Información y comunicaciones); sizeclas=GE10 (empresas de 10 o más empleados, "
            "la única con dato UE-27). Las tablas públicas solo llegan a ISCO-08 de 1 dígito: "
            "no existe el grupo 25 (ICT professionals), así que OC2 dentro de NACE J es el proxy más cercano."
        ),
        "license": "Reutilización de datos estadísticos autorizada (comercial o no) citando la fuente; Decisión 2011/833/UE de la Comisión",
        "licenseUrl": "https://ec.europa.eu/eurostat/web/main/help/copyright-notice",
        "year": anio,
        "occupation": "ISCO-08 OC2 Professionals (grupo 2 completo) en NACE Rev.2 J Información y comunicaciones; el ISCO 25 no está publicado",
        "unit": "EUR brutos anuales (media)",
        "spain": prof_j.get("ES"),
        "eu27": prof_j.get("EU27_2020"),
        "countries": paises,
        "extra": {
            "updatedAtSource": datos.get("updated"),
            "sectorJAllOccupations": {"spain": todas_j.get("ES"), "eu27": todas_j.get("EU27_2020")},
            "allActivitiesProfessionalsGE10": {
                "spain": valor("ES", "OC2", "B-S", "GE10"),
                "eu27": valor("EU27_2020", "OC2", "B-S", "GE10"),
            },
        },
    }


def main():
    ine = extraer_ine()
    time.sleep(PAUSA)
    eurostat = extraer_eurostat()
    salida = {"meta": {"extractedAt": date.today().isoformat()}, "ine": ine, "eurostat": eurostat}
    SALIDA.write_text(json.dumps(salida, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Escrito {SALIDA}")


if __name__ == "__main__":
    main()
