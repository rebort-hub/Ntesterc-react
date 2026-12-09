# @author: ntesterc

from __future__ import annotations

from pathlib import Path


def extract_document_text(file_path: Path, filename: str) -> str:
    suffix = Path(filename).suffix.lower()
    if suffix in {".txt", ".md", ".markdown", ".json", ".csv"}:
        return file_path.read_text(encoding="utf-8", errors="ignore").strip()

    if suffix == ".pdf":
        from pypdf import PdfReader

        reader = PdfReader(str(file_path))
        parts: list[str] = []
        for page in reader.pages:
            text = page.extract_text() or ""
            if text.strip():
                parts.append(text.strip())
        return "\n\n".join(parts).strip()

    if suffix in {".docx"}:
        from docx import Document

        doc = Document(str(file_path))
        return "\n".join(p.text.strip() for p in doc.paragraphs if p.text.strip()).strip()

    raise ValueError(f"暂不支持的文件格式: {suffix or '未知'}")
