import streamlit as st
import streamlit.components.v1 as components
from pathlib import Path

st.set_page_config(page_title="Frontend in Streamlit", layout="wide")
st.title("Embedding HTML/CSS/JS inside Streamlit")

# Read the HTML file (single-file inline is easiest)
html_path = Path(__file__).parent / "index.html"
html = html_path.read_text(encoding="utf-8")

# Show the HTML inside an iframe
components.html(html, height=700, scrolling=True)
