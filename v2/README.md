# Suyash Bhavsar's portfolio (v2): "Your Turn"

A static site: HTML, CSS and a little vanilla JavaScript. No framework, no external requests. The page is a scripted phone call with the visitor.

## Run it

From the repository root:

```bash
python3 v2/build.py                                  # writes v2/index.html
python3 -m http.server 8090 --bind 127.0.0.1         # then open http://127.0.0.1:8090/v2/index.html
```

Serve from the repository root, not from `v2/`: the preview reads images and the resume from `../public/`.
To preview exactly what you will deploy, run `python3 v2/build.py --dist` and serve `v2/dist` instead.

## Edit the content

All text lives in `v2/content.json`. Layout is in `template.html`, `styles.css` and `main.js`. After a change, run `python3 v2/build.py`.

- The hero call script: `call.intro`, plus the answers under `call.interrupt` and `call.pass`.
- Projects: `vad`, `sim`, `agent`. Work history: `work`. Skills: `skills`. About: `about`. Contact: `contact`.
- Missing facts are listed under `todo` in the JSON, and `build.py` prints them. Nothing in `todo` is shown on the page.
- An empty link is not rendered, so add the Voice Simulator repo URL by adding a `codeUrl` and a link line in `template.html`.

## Deploy

Build a self-contained folder first:

```bash
python3 v2/build.py --dist     # writes v2/dist
```

- **GitHub Pages:** the current workflow in `.github/workflows/` still builds the old site with `tools/personalize.py`. Replace the "Build" and "Assemble site" steps with `python3 v2/build.py --dist`, and upload `v2/dist` as the Pages artifact. `CNAME` is copied for you.
- **Netlify:** build command `python3 v2/build.py --dist`, publish directory `v2/dist`.
- **Vercel:** same build command, output directory `v2/dist`, framework preset "Other".

## Before you go live

- Update `public/resume.pdf`: it still has the old email and a phone number.
- Replace `og.png` if you change the headline (it is a 1200 x 630 picture).
- Check that you are allowed to publish the screenshots (`public/projects/`).
