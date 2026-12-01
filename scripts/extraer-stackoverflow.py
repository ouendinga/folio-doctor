#!/usr/bin/env python3
"""Extrae de los microdatos de la Stack Overflow Developer Survey 2025 las
cifras de quien responde desde España y escribe
src/data/market/stackoverflow-2025-es.json.

Uso (ejecutar con -I y fuera de la carpeta del CSV, que es dato no confiable):
    python3 -I scripts/extraer-stackoverflow.py RUTA/results.csv [salida.json]

Descarga del CSV (GitHub LFS, ~140 MB):
    https://media.githubusercontent.com/media/StackExchange/Survey/main/packages/archive/2025/results.csv

Licencia de los datos: ODbL 1.0 (https://opendatacommons.org/licenses/odbl/1-0/),
contenidos bajo DbCL 1.0. Exige atribución y compartir igual las bases derivadas.
Solo biblioteca estándar.
"""
import csv
import json
import statistics
import sys
from datetime import date
from pathlib import Path

MIN_N = 10                  # menos respuestas con salario -> null
SAL_MIN, SAL_MAX = 8000, 400000   # euros brutos/año; fuera de rango = absurdo
REDONDEO = 500

# Tramos de experiencia profesional (columna WorkExp), sin solape.
TRAMOS = ["<2", "2-5", "5-10", ">10"]


def tramo(anios):
    if anios < 2:
        return "<2"
    if anios < 5:
        return "2-5"
    if anios < 10:
        return "5-10"
    return ">10"


# Rol de FolioDoctor -> categorías de DevType 2025 (pregunta multirrespuesta:
# una persona cuenta en cada rol que haya marcado).
# Sin equivalente en 2025 y por tanto omitidos: Product Design (UI/UX),
# Scrum Master & Agile Coach, Tech Lead.
ROLES = {
    "Backend Developer": ["Developer, back-end"],
    "Data Analyst & BI": ["Data or business analyst"],
    "Data Engineer": ["Data engineer"],
    "Data Scientist": ["Data scientist"],
    "DevOps & SRE": ["DevOps engineer or professional", "Cloud infrastructure engineer"],
    "Engineering Management": ["Engineering manager"],
    "Frontend Developer": ["Developer, front-end"],
    "Full-Stack Developer": ["Developer, full-stack"],
    "ML Engineer": ["AI/ML engineer"],
    "Mobile Developer": ["Developer, mobile"],
    "Product Manager": ["Product manager"],
    "Project & Delivery Manager": ["Project manager"],
    "QA & Testing": ["Developer, QA or test"],
    "Software Architect": ["Architect, software or solutions"],
    "SysAdmin": ["System administrator"],
    "Security Engineer": ["Cybersecurity or InfoSec professional"],
}

# Tecnología FolioDoctor -> (columna de la encuesta, valor exacto).
# No preguntadas en 2025 (omitidas): Pandas, Spark, Hadoop, TensorFlow, PyTorch,
# Scikit-learn, LangChain, Kafka, Jenkins, React Native, Flutter, Ionic, .NET.
# CSS se aproxima con la opción "HTML/CSS"; Bash con "Bash/Shell (all shells)".
L, P, W, D = ("LanguageHaveWorkedWith", "PlatformHaveWorkedWith",
              "WebframeHaveWorkedWith", "DatabaseHaveWorkedWith")
TECH = {
    "Python": (L, "Python"), "Java": (L, "Java"), "Node.js": (W, "Node.js"),
    "PHP": (L, "PHP"), "C#": (L, "C#"), "C++": (L, "C++"), "Go": (L, "Go"),
    "Ruby": (L, "Ruby"), "Rust": (L, "Rust"), "React": (W, "React"),
    "Angular": (W, "Angular"), "Vue": (W, "Vue.js"), "Kotlin": (L, "Kotlin"),
    "Swift": (L, "Swift"), "R": (L, "R"), "Scala": (L, "Scala"),
    "AWS": (P, "Amazon Web Services (AWS)"), "Azure": (P, "Microsoft Azure"),
    "Kubernetes": (P, "Kubernetes"), "Google Cloud": (P, "Google Cloud"),
    "Bash": (L, "Bash/Shell (all shells)"), "Terraform": (P, "Terraform"),
    "Ansible": (P, "Ansible"), "PowerShell": (L, "PowerShell"),
    "SQL": (L, "SQL"), "TypeScript": (L, "TypeScript"),
    "JavaScript": (L, "JavaScript"), "CSS": (L, "HTML/CSS"),
    "Docker": (P, "Docker"), "PostgreSQL": (D, "PostgreSQL"),
    "Spring Boot": (W, "Spring Boot"),
}

MODO = {
    "Remote": "remote",
    "Hybrid (some remote, leans heavy to in-person)": "hybrid",
    "Hybrid (some in-person, leans heavy to flexibility)": "hybrid",
    # «a tu elección» se agrupa con híbrido (ni fijo en oficina ni 100 % remoto)
    "Your choice (very flexible, you can come in when you want or just as needed)": "hybrid",
    "In-person": "onsite",
}


def a_num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def redondea(x):
    return int(round(x / REDONDEO) * REDONDEO)


def resumen(valores):
    if len(valores) < MIN_N:
        return None
    q = statistics.quantiles(valores, n=4, method="inclusive")
    return {"n": len(valores), "p25": redondea(q[0]),
            "p50": redondea(q[1]), "p75": redondea(q[2])}


def tabla(filas):
    """filas: lista de (tramo, salario). Devuelve dict tramo -> resumen|None."""
    return {t: resumen([s for tr, s in filas if tr == t]) for t in TRAMOS}


def main():
    ruta = Path(sys.argv[1])
    salida = Path(sys.argv[2]) if len(sys.argv) > 2 else (
        Path(__file__).resolve().parent.parent / "src/data/market/stackoverflow-2025-es.json")
    csv.field_size_limit(sys.maxsize)  # hay celdas > 128 KB
    with open(ruta, encoding="utf-8-sig", newline="") as f:
        es = [r for r in csv.DictReader(f) if r["Country"] == "Spain"]

    # Tipo de cambio EUR->USD implícito: mediana de Converted/CompTotal en filas EUR.
    ratios = [a_num(r["ConvertedCompYearly"]) / a_num(r["CompTotal"]) for r in es
              if r["Currency"].startswith("EUR") and a_num(r["CompTotal"])
              and a_num(r["ConvertedCompYearly"])]
    eurusd = statistics.median(ratios)

    # Salario anual bruto en euros (CompTotal es anual según la pregunta 2025).
    registros = []  # (roles DevType, tramo, salario)
    for r in es:
        exp = a_num(r["WorkExp"])
        if exp is None:  # NA: sin experiencia declarada, no se puede encuadrar
            continue
        if r["Currency"].startswith("EUR"):
            sal = a_num(r["CompTotal"])
        else:  # otra moneda: se usa la cifra en USD de la encuesta y se pasa a EUR
            usd = a_num(r["ConvertedCompYearly"])
            sal = usd / eurusd if usd else None
        if sal is None or not (SAL_MIN <= sal <= SAL_MAX):
            continue
        registros.append((set(r["DevType"].split(";")), tramo(exp), sal))

    by_role = {}
    for rol, cats in ROLES.items():
        filas = [(t, s) for dt, t, s in registros if dt & set(cats)]
        by_role[rol] = tabla(filas)

    def pct(col, valor):
        base = [r for r in es if r[col] not in ("", "NA")]
        return round(100 * sum(valor in r[col].split(";") for r in base) / len(base), 1)

    tech = {n: pct(c, v) for n, (c, v) in TECH.items()}

    modos = [MODO[r["RemoteWork"]] for r in es if r["RemoteWork"] in MODO]
    work_mode = {k: round(100 * modos.count(k) / len(modos), 1)
                 for k in ("remote", "hybrid", "onsite")}

    out = {
        "meta": {
            "source": "Stack Overflow Developer Survey 2025 (microdatos), solo Country = Spain",
            "url": "https://survey.stackoverflow.co/2025/",
            "license": "ODbL 1.0 (datos); DbCL 1.0 (contenidos)",
            "licenseUrl": "https://opendatacommons.org/licenses/odbl/1-0/",
            "edition": "2025",
            "respondentsSpain": len(es),
            "withSalarySpain": len(registros),
            "method": (
                "Respuestas con Country=Spain; salario anual bruto en EUR (CompTotal si la moneda es EUR; "
                f"si no, ConvertedCompYearly en USD / {eurusd:.4f}, mediana EUR->USD implícita de la propia encuesta), "
                f"descartando < {SAL_MIN} o > {SAL_MAX} EUR y quien no declara WorkExp. "
                "Experiencia = WorkExp (años profesionales); percentiles inclusivos redondeados a 500; "
                f"celdas con n < {MIN_N} = null; DevType es multirrespuesta, así que una persona cuenta en cada rol marcado."
            ),
            "extractedAt": date.today().isoformat(),
        },
        "byRole": by_role,
        "allDevs": tabla([(t, s) for _, t, s in registros]),
        "tech": tech,
        "workMode": work_mode,
    }
    salida.parent.mkdir(parents=True, exist_ok=True)
    salida.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"España {len(es)}, con salario {len(registros)}, EUR->USD {eurusd:.4f} -> {salida}")


if __name__ == "__main__":
    main()
