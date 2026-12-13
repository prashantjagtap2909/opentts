# Security policy

OpenTTS is frontend-only: texts, recordings and settings never leave
the user's browser (texts/settings in localStorage, recordings in
IndexedDB). There are no accounts and no server-side processing of
user content. The Neural engine downloads its speech model once from
the Hugging Face hub; generation is local afterwards.

## Reporting a vulnerability

Please report privately via GitHub's *Report a vulnerability* button on
the repository (Security -> Advisories), or email the maintainers. Do
not open a public issue for security problems.

Areas of particular interest: cross-site scripting through imported
files, anything that could make user text leave the browser without an
explicit export/download action, and unsafe loading of neural model
files.

We aim to acknowledge reports within a few days and ship fixes promptly.
