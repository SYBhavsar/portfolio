"""Build the site from content.json and template.html.

    python3 v2/build.py          preview: v2/index.html (uses ../public/ assets)
    python3 v2/build.py --dist   deployable folder: v2/dist (self-contained)
"""

import html
import json
import re
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parent / "public"
Content = dict[str, object]

_SVG = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">{}</svg>'
ICONS = {
    "mic": _SVG.format('<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>'),
    "server": _SVG.format('<rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M7 7h.01M7 17h.01"/>'),
    "chip": _SVG.format('<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>'),
    "search": _SVG.format('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>'),
    "speaker": _SVG.format('<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>'),
}


def esc(value: object) -> str:
    return html.escape(str(value))


def section(content: Content, key: str) -> Content:
    node = content[key]
    if not isinstance(node, dict):
        raise TypeError(f"{key} must be an object")
    return node


def items(node: Content, key: str) -> list[Content]:
    found = node[key]
    if not isinstance(found, list):
        raise TypeError(f"{key} must be a list")
    return found


def lookup(content: Content, dotted: str) -> str:
    node: object = content
    for key in dotted.split("."):
        if not isinstance(node, dict):
            raise KeyError(dotted)
        node = node[key]
    return str(node)


def fragments(content: Content) -> dict[str, str]:
    hero, sim, agent = section(content, "hero"), section(content, "sim"), section(content, "agent")
    work, skills, about = section(content, "work"), section(content, "skills"), section(content, "about")

    facts = "\n".join(
        f'        <div><dt>{esc(f["label"])}</dt><dd>{esc(f["value"])}</dd></div>' for f in items(hero, "facts")
    )
    nav = "\n".join(f'      <a href="{esc(n["href"])}">{esc(n["label"])}</a>' for n in items(content, "nav"))


    stages = "\n".join(
        '          <li><div class="node"><span class="ico">{icon}</span>'
        '<span class="nm">{name}</span><span class="tech">{tech}</span></div><p>{text}</p></li>'.format(
            icon=ICONS[str(s["icon"])], name=esc(s["name"]), tech=esc(s["tech"]), text=esc(s["text"])
        )
        for s in items(agent, "stages")
    )

    jobs = "\n".join(
        '        <li><p class="when">{}</p><div><h3>{}</h3><p class="small">{}</p><ul>{}</ul></div></li>'.format(
            esc(job["dates"]),
            esc(job["role"]),
            esc(job["title"]),
            "".join(f'<li><strong>{esc(b["head"])}</strong><span>{esc(b["text"])}</span></li>' for b in job["bullets"]),  # type: ignore[attr-defined]
        )
        for job in items(work, "jobs")
    )
    skill_rows = "\n".join(
        f'        <li><h3>{esc(g["part"])}</h3><ul class="skill-tags">'
        + "".join(f'<li{" class=\"core\"" if t["core"] else ""}>{esc(t["name"])}</li>' for t in g["tools"])  # type: ignore[attr-defined]
        + "</ul></li>"
        for g in items(skills, "groups")
    )
    def points(node: Content, key: str) -> str:
        return "\n".join(f"          <li>{esc(p)}</li>" for p in node[key])  # type: ignore[attr-defined]

    vad = section(content, "vad")
    person = {
        "@context": "https://schema.org",
        "@type": "Person",
        "name": content["name"],
        "jobTitle": "Voice AI Engineer",
        "address": {"@type": "PostalAddress", "addressLocality": "Pune", "addressCountry": "IN"},
        "url": content["siteUrl"],
        "sameAs": [content["linkedin"], content["github"]],
    }
    arch = section(work, "arch")
    layer_list = items(arch, "layers")
    between = items(arch, "between")
    parts: list[str] = []
    for i, layer in enumerate(layer_list):
        chips = "".join(f"<span>{esc(x)}</span>" for x in layer["items"])  # type: ignore[attr-defined]
        parts.append(
            f'          <li class="lyr" style="--i:{i}"><button type="button" class="layer">'
            f'<span class="lname">{esc(layer["name"])}</span><span class="chips">{chips}</span></button>'
            '<span class="tap" aria-hidden="true"></span></li>'
        )
        if i < len(between):
            one_way = "" if between[i]["up"] else " oneway"
            parts.append(
                f'          <li class="between{one_way}" aria-hidden="true"><span class="lane down"></span>'
                f'<span class="lane up"></span><span class="blabel">{esc(between[i]["text"])}</span></li>'
            )
    layers = "\n".join(parts)
    legend = "\n".join(
        f'          <li class="{esc(k["kind"])}"><i></i>{esc(k["text"])}</li>' for k in items(arch, "legend")
    )
    return {
        "archLayers": layers,
        "archLegend": legend,
        "heroFacts": facts,
        "navLinks": nav,
        "simFeatures": "\n".join(
            f'          <li><strong>{esc(f["title"])}</strong><span>{esc(f["text"])}</span></li>'
            for f in items(sim, "features")
        ),
        "simFlow": "\n".join(
            f'          <li><strong>{esc(s["name"])}</strong><span>{esc(s["text"])}</span></li>'
            for s in items(section(sim, "flow"), "steps")
        ),
        "simTurns": "\n".join(
            f'            <li><b>{esc(t["who"])}</b> {esc(t["text"])}</li>'
            for t in items(section(sim, "verdict"), "turns")
        ),
        "agentStages": stages,
        "workJobs": jobs,
        "skillRows": skill_rows,
        "aboutPoints": points(about, "points"),
        "agentFeatures": "\n".join(
            f'          <li{" class=\"limit\"" if f.get("limit") else ""}><strong>{esc(f["title"])}</strong>'
            f'<span>{esc(f["text"])}</span></li>'
            for f in items(agent, "features")
        ),
        "vadHead": "".join(f'<th scope="col">{esc(c)}</th>' for c in section(vad, "results")["columns"]),  # type: ignore[attr-defined]
        "vadRows": "\n".join(
            '              <tr><th scope="row">{}</th>{}</tr>'.format(
                esc(r["label"]),
                "".join(
                    f'<td{" class=\"best\"" if i == r["best"] else ""}>{esc(n)}</td>'
                    for i, n in enumerate(r["values"])  # type: ignore[arg-type]
                ),
            )
            for r in items(section(vad, "results"), "rows")
        ),
        "vadSteps": "\n".join(
            f'          <li><strong>{esc(s["name"])}</strong><span>{esc(s["text"])}</span></li>'
            for s in items(section(vad, "how"), "steps")
        ),
        "vadRank": "\n".join(
            f'            <li><span class="who">{esc(r["name"])}</span><span class="bar" aria-hidden="true">'
            f'<i style="width: {int(str(r["score"]))}%"></i></span><strong>{esc(r["score"])}</strong></li>'
            for r in items(section(vad, "best"), "ranking")
        ),
        "vadFindings": points(section(vad, "best"), "findings"),
        "vadTags": "".join(f"<li>{esc(t)}</li>" for t in vad["tags"]),  # type: ignore[attr-defined]
        "json": json.dumps({k: v for k, v in content.items() if k != "todo"}, ensure_ascii=False).replace("<", "\\u003c"),
        "personJson": json.dumps(person, ensure_ascii=False).replace("<", "\\u003c"),
    }


def render(content: Content) -> str:
    raw = fragments(content)

    def fill(match: re.Match[str]) -> str:
        key = match.group(1)
        return raw[key] if key in raw else esc(lookup(content, key))

    template = (HERE / "template.html").read_text(encoding="utf-8")
    return re.sub(r"\{\{([\w.]+)\}\}", fill, template)


def build(dist: bool) -> None:
    content: Content = json.loads((HERE / "content.json").read_text(encoding="utf-8"))
    if dist:
        content["assetBase"] = ""
    page = render(content)

    if not dist:
        (HERE / "index.html").write_text(page, encoding="utf-8")
    else:
        out = HERE / "dist"
        shutil.rmtree(out, ignore_errors=True)
        (out / "projects").mkdir(parents=True)
        (out / "index.html").write_text(page, encoding="utf-8")
        for name in ("styles.css", "main.js", "icon.svg", "og.png"):
            shutil.copy(HERE / name, out / name)
        shutil.copytree(HERE / "fonts", out / "fonts")
        shutil.copytree(PUBLIC / "audio", out / "audio")
        site = str(content["siteUrl"])
        (out / "sitemap.xml").write_text(
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
            f"<url><loc>{site}</loc></url></urlset>\n",
            encoding="utf-8",
        )
        (out / "robots.txt").write_text(
            f"User-agent: *\nAllow: /\nSitemap: {site}sitemap.xml\n", encoding="utf-8"
        )
        for name in ("resume.pdf", "CNAME"):
            shutil.copy(PUBLIC / name, out / name)
        for name in ("vad-accuracy.png", "voice-simulator-crop.png", "voice-simulator-cases.png", "monitoring-view.png"):
            shutil.copy(PUBLIC / "projects" / name, out / "projects" / name)

    for name in ("agent", "vad", "sim"):
        if "example.com" in str(section(section(content, name), "demo")["url"]):
            print(f"WARNING: the demo link is a mock (example.com). Replace {name}.demo.url before going live.")
    todo = content.get("todo", [])
    if isinstance(todo, list) and todo:
        print("Still to add:")
        for line in todo:
            print(f"  {line}")


if __name__ == "__main__":
    build("--dist" in sys.argv)
