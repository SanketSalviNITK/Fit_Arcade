# FIT-ARCADE — JIDPS Extended Journal Manuscript (SAGE)

**Target Venue:** *Journal of Integrated Design and Process Science* (JIDPS) — SAGE Publications (`https://journals.sagepub.com/home/jid`), official flagship journal of SDPS.

**Type:** Extended Journal Version ($>50\%$ new material) of our accepted **SDPS 2026** conference paper (`papers/sdps/main-short.tex`).

## Package Contents (Double-Blind Ready)

| File | Role | Upload Slot in SAGE Portal |
|---|---|---|
| `main.tex` | **Anonymized** main journal manuscript (no author names, affiliations, or identifying URLs) | Main Document (PDF / LaTeX) |
| `title-page.tex` | Separate Title Page with all 7 MIT-WPU authors, ORCID placeholder, CRediT, Ethics, Funding, COI, Data/Code URLs & AI Disclosure | Title Page (separate file) |
| `cover-letter.md` | Editorial Cover Letter transparently disclosing the accepted SDPS 2026 paper and $>50\%$ extension delta | Cover Letter |
| `references.bib` | 27 CrossRef/DataCite-verified BibTeX references + 2 anonymized self-citations | Bibliography |
| `figures/fig1_extended_arch.png` | Extended 8-discipline architecture (DP1–DP5 base + DP6–DP8 new extensions) | Figure 1 |
| `figures/fig2_combat_aum_pipeline.png` | 22-motion priority arbitration + `AumAnalyzer` 48-bar FFT cool-down pipeline | Figure 2 |
| `figures/fig3_longitudinal_process.png` | 21-Day Omega Protocol state machine & forgiving Cryo-Shield buffer | Figure 3 |
| `figures/fig4_interface_mosaic.png` | 4-panel real anonymized interface mosaic (onboarding, 21-day map, coach moves, analytics) | Figure 4 |

## How to Build

### Local or Overleaf (Immediate Build)
`main.tex` uses clean standard LaTeX (`article`, 11pt, `natbib` / `apalike`) so it compiles immediately with zero extra `.cls` installs:

```bash
pdflatex main && bibtex main && pdflatex main && pdflatex main
pdflatex title-page
```

### Switching to Official SAGE `sagej.cls` (Optional Camera-Ready)
Download the official SAGE LaTeX bundle (`sagej.cls` + `SageH.bst`) from Overleaf or <https://journals.sagepub.com/author-instructions/JID>, drop them into this folder, and change `\documentclass[11pt,a4paper]{article}` to `\documentclass[Afour,sageh,times]{sagej}` (with `\bibliographystyle{SageH}`).

## Pre-Submission Author Checklist
- [ ] Insert your ORCID in `title-page.tex`.
- [ ] Verify whether SDPS 2026 chairs have opened a **JIDPS Special Issue** (select it in the SAGE submission portal if invited!).
- [ ] Compile `main.tex` and `title-page.tex` to PDF (locally or on Overleaf) and verify double-blind anonymization in `main.pdf`.
- [ ] Paste `cover-letter.md` into the SAGE portal Cover Letter field.
