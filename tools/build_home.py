"""Builds index.html and ta/index.html from one template and strings.js.

Run from the project folder:  python3 tools/build_home.py
Edit words in strings.js, layout here, behaviour in story.js.
"""
import json, pathlib, re, html

ROOT = pathlib.Path(__file__).resolve().parent.parent
STRINGS = json.loads(re.sub(r'^\s*export default\s*', '', (ROOT / 'strings.js').read_text()))
V = '30'  # bump to make browsers fetch fresh CSS and JS

ARROW = '<i aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14"><path d="M3 8h9M8.5 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></i>'
DOWN = '<i aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 3v9M4 8.5l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></i>'
WA_ICON = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>'


def build(lang):
    s = STRINGS[lang]
    e = lambda path: html.escape(path_get(s, path))
    up = '' if lang == 'en' else '../'
    switch = 'ta/' if lang == 'en' else '../'
    canon = 'https://tnsolarsolution.com/' + ('' if lang == 'en' else 'ta/')
    n = s['nav']
    links = [('residential-solar/', n['homes']), ('commercial-solar/', n['business']), ('agricultural-solar/', n['farms']),
             ('subsidy/', n['subsidy']), ('solar-calculator/', n['calc']), ('projects/', n['projects']), ('about/', n['about'])]
    menu = [('./', n['home'])] + links[:5] + [('price-transparency/', n['prices'])] + links[5:] + [('faq/', n['faq']), ('contact/', n['contact'])]
    a = lambda pairs: '\n'.join(f'          <a href="{h}">{html.escape(t)}</a>' for h, t in pairs)
    cheques = '\n'.join(
        f'          <li class="cheque{" cheque--total" if i == 3 else ""}"><span class="cheque-t"></span><b class="cheque-v"></b><span class="cheque-s"></span></li>' for i in range(4))
    J = s['journey']
    def step(i, st):
        extra = ''
        if i == 0:
            ch = J['chat']
            bubbles = ''.join(f'<p class="msg msg--{w}{" msg--file" if n == 2 else ""}">{html.escape(t)}</p>' for n, (w, t) in enumerate(ch['msgs']))
            extra = f'\n          <div class="chat" aria-hidden="true"><b class="chat-name">{html.escape(ch["name"])}</b>{bubbles}</div>'
        if i == 2:
            extra = (f'\n          <div class="quote-card"><b>{html.escape(J["quote"]["h"])}</b>'
                     '<dl id="quoteCard"><div><dt></dt><dd></dd></div><div><dt></dt><dd></dd></div><div><dt></dt><dd></dd></div></dl>'
                     f'<span class="hint">{html.escape(J["quote"]["note"])}</span></div>')
        if i == 9:
            card = ('<div class="note-card"><span class="note-ico" aria-hidden="true">₹</span><div class="note-body">'
                    '<span class="note-top"></span><b class="note-amt"></b><span class="note-line"></span><span class="note-chip"></span></div></div>')
            extra = f'\n          <div class="paid">{card}{card}<p class="note-foot">{html.escape(J["paid"]["note"])}</p></div>'
        if i == 10:
            extra = (f'\n          <p class="big"><span id="units">0</span> <small class="units-label">{html.escape(J["unitsLabel"])}</small></p>'
                     f'\n          <p class="pill"><span id="afterLabel">{html.escape(J["billAfter"])}</span> <b id="afterValue"></b> <span id="afterPer"></span></p>')
        return f'''        <div class="caption caption--step" id="step{i + 1}" data-step="{i}">
          <p class="step-no">{html.escape(J['of'].replace('{n}', str(i + 1)))}</p>
          <h2 id="h-j{i}">{html.escape(st['t'])}</h2>
          <p class="line" id="jline{i}">{html.escape(st['d'])}</p>{extra}
        </div>'''
    # One pinned scene: the reel plays straight through and the ten steps crossfade over it.
    journey = f'''    <section class="ch ch--journey" id="how" data-ch="journey" aria-label="{html.escape(J['rail'])}">
      <div class="ch-ui">
{chr(10).join(step(i, st) for i, st in enumerate(J['steps']))}
      </div>
    </section>'''
    rail = '\n'.join(f'      <li>{html.escape(st["t"])}</li>' for st in J['steps'])
    nxt = '\n'.join(f'              <li>{html.escape(x)}</li>' for x in s['quoteForm']['next'])
    f = s['footer']
    return f'''<!doctype html>
<html lang="{lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{e('title')}</title>
  <meta name="description" content="{e('description')}">
  <link rel="canonical" href="{canon}">
  <link rel="alternate" hreflang="en" href="https://tnsolarsolution.com/">
  <link rel="alternate" hreflang="ta" href="https://tnsolarsolution.com/ta/">
  <link rel="alternate" hreflang="x-default" href="https://tnsolarsolution.com/">
  <meta property="og:title" content="{e('title')}">
  <meta property="og:description" content="{e('description')}">
  <meta property="og:type" content="website">
  <meta property="og:image" content="https://tnsolarsolution.com/assets/home-after.webp">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Anek+Tamil:wdth,wght@75..125,100..800&display=swap" rel="stylesheet">
  <link rel="icon" type="image/png" href="{up}assets/logo-mark.png">
  <link rel="preload" as="image" href="{up}assets/seq/desk/00.webp" media="(min-aspect-ratio: 9/10)">
  <link rel="preload" as="image" href="{up}assets/seq/phone/00.webp" media="(max-aspect-ratio: 9/10)">
  <link rel="stylesheet" href="{up}site.css?v={V}">
  <link rel="stylesheet" href="{up}home.css?v={V}">
  <script type="module" src="{up}site.js?v={V}"></script>
  <script type="module" src="{up}story.js?v={V}"></script>
  <script type="application/ld+json">
  {{"@context": "https://schema.org", "@type": "LocalBusiness", "name": "TN Solar Solution", "description": {json.dumps(s['description'], ensure_ascii=False)}, "url": "{canon}", "logo": "https://tnsolarsolution.com/assets/tn-solar-logo.png", "image": "https://tnsolarsolution.com/assets/home-after.webp", "telephone": "+91-6374078085", "email": "office@tnsolarsolution.com", "address": {{"@type": "PostalAddress", "streetAddress": "111/A28", "addressLocality": "Perambalur", "addressRegion": "Tamil Nadu", "addressCountry": "IN"}}, "areaServed": "Tamil Nadu"}}
  </script>
</head>
<body data-segment="home" data-scene="hero">
  <a class="skip" href="#choose">{e('skip')}</a>
  <div class="stage" id="stage" aria-hidden="true">
    <canvas id="film" class="on"></canvas>
  </div>
  <div class="scrim" aria-hidden="true"></div>
  <ol class="rail" aria-hidden="true">
{rail}
  </ol>

  <header class="nav">
    <a class="brand" href="./" aria-label="{e('brand')}">
      <img src="{up}assets/logo-mark.png" alt="" width="44" height="44">
      <span>TN Solar Solution</span>
    </a>
    <nav class="nav-links" aria-label="{e('nav.main')}">
{a(links)}
    </nav>
    <div class="nav-end">
      <a class="lang" href="{switch}" lang="{'ta' if lang == 'en' else 'en'}" hreflang="{'ta' if lang == 'en' else 'en'}">{e('switchLabel')}</a>
      <a class="btn btn--glass" href="#quote">{e('quote')} {ARROW}</a>
      <details class="menu">
        <summary>{e('nav.menu')}</summary>
        <nav aria-label="{e('nav.main')}">
{a(menu)}
        </nav>
      </details>
    </div>
  </header>

  <main>
    <section class="ch ch--hero" data-ch="hero" aria-labelledby="h-hero">
      <div class="ch-ui">
        <div class="hero-text">
          <p class="badge"><b>{e('hero.badge1')}</b> {e('hero.badge2')}</p>
          <h1 id="h-hero">{e('hero.h1a')} <span>{e('hero.h1b')}</span></h1>
          <p class="lede">{e('hero.lede')}</p>
          <a class="btn" href="#choose">{e('hero.cta')} {DOWN}</a>
        </div>
        <p class="film-caption" id="filmCaption" aria-hidden="true">{html.escape(s['hero']['film'][0])}</p>
      </div>
    </section>

    <section class="ch ch--choose" id="choose" data-ch="choose" aria-labelledby="h-choose">
      <div class="ch-ui">
        <div class="center">
          <h2 id="h-choose">{e('choose.h')}</h2>
          <div class="tiles" role="group" aria-labelledby="h-choose">
            <button type="button" data-segment="home" aria-pressed="true"><img src="{up}assets/home-after-sm.webp" alt="" loading="lazy"><b>{e('choose.home')}</b><span>{e('choose.homeSub')}</span></button>
            <button type="button" data-segment="business" aria-pressed="false"><img src="{up}assets/scenes/business-after.webp" alt="" loading="lazy"><b>{e('choose.business')}</b><span>{e('choose.businessSub')}</span></button>
            <button type="button" data-segment="farm" aria-pressed="false"><img src="{up}assets/scenes/farm-after.webp" alt="" loading="lazy"><b>{e('choose.farm')}</b><span>{e('choose.farmSub')}</span></button>
          </div>
          <a class="btn" href="#bill"><span id="chooseGo">{e('choose.go.home')}</span> {DOWN}</a>
        </div>
      </div>
    </section>

    <section class="ch ch--bill" id="bill" data-ch="bill" aria-labelledby="billH">
      <div class="ch-ui">
        <div class="caption">
          <h2 id="billH">{e('bill.home.h')}</h2>
          <p class="big" id="billCount" aria-hidden="true"></p>
          <p class="line" id="billLine">{e('bill.home.line')}</p>
        </div>
      </div>
    </section>

{journey}

    <section class="ch ch--subsidy" id="subsidy" data-ch="subsidy" aria-labelledby="subH">
      <div class="ch-ui">
        <div class="caption caption--side">
          <h2 id="subH">{e('subsidy.home.h')}</h2>
          <ol class="cheques">
{cheques}
          </ol>
          <a class="text-link" href="subsidy/">{e('subsidy.guide')}</a>
        </div>
      </div>
    </section>

    <section class="ch ch--calc" id="calculator" data-ch="calc" aria-labelledby="calcH">
      <div class="ch-ui">
        <div class="glass calc">
          <h2 id="calcH">{e('calc.home')}</h2>
          <div id="billBox">
            <output class="fig" id="billOut" for="billRange"></output>
            <input type="range" id="billRange" aria-labelledby="calcH">
          </div>
          <div class="hp" id="pumpBox" role="group" aria-labelledby="calcH" hidden>
            <button type="button" data-hp="3" aria-pressed="false">3 HP</button>
            <button type="button" data-hp="5" aria-pressed="true">5 HP</button>
            <button type="button" data-hp="7.5" aria-pressed="false">7.5 HP</button>
            <button type="button" data-hp="10" aria-pressed="false">10 HP</button>
          </div>
          <p class="hint" id="calcHint">{e('calc.drag')}</p>
          <dl class="results" id="results" aria-live="polite">
            <div><dt></dt><dd></dd></div><div><dt></dt><dd></dd></div><div><dt></dt><dd></dd></div><div><dt></dt><dd></dd></div>
          </dl>
          <p class="hint" id="calcNote"></p>
        </div>
      </div>
    </section>

    <section class="ch ch--proof" data-ch="proof" aria-labelledby="h-proof">
      <div class="ch-ui">
        <div class="caption">
          <h2 id="h-proof">{e('proof.h')}</h2>
          <dl class="counts">
            <div><dd><span data-count="178">178</span></dd><dt>{e('proof.installs')}</dt></div>
            <div><dd><span data-count="647">647</span> kW</dd><dt>{e('proof.capacity')}</dt></div>
            <div><dd><span data-count="32">32</span></dd><dt>{e('proof.districts')}</dt></div>
          </dl>
          <figure class="review"><blockquote>{e('proof.review')}</blockquote><figcaption>{e('proof.who')}</figcaption></figure>
          <p class="line">{e('proof.women')} <a class="text-link text-link--light" href="projects/">{e('proof.more')}</a></p>
        </div>
      </div>
    </section>

    <section class="ch ch--quote" id="quote" data-ch="quote" aria-labelledby="h-quote">
      <div class="ch-ui">
        <div class="glass">
          <h2 id="h-quote">{e('quoteForm.h')}</h2>
          <form id="lead">
            <label>{e('quoteForm.name')} <input name="name" autocomplete="name" required></label>
            <label>{e('quoteForm.district')}
              <select name="district" id="district" required><option value="">{e('quoteForm.choose')}</option></select>
            </label>
            <details class="preview">
              <summary>{e('quoteForm.preview')}</summary>
              <pre id="preview"></pre>
              <ol class="next">
{nxt}
              </ol>
            </details>
            <div class="actions">
              <button class="btn" type="submit">{e('quoteForm.send')} {ARROW}</button>
              <a class="btn btn--ghost" href="tel:+916374078085">{e('quoteForm.call')} {ARROW}</a>
            </div>
            <p class="hint status" id="leadStatus" role="status"></p>
            <p class="hint">{e('quoteForm.note')} +91 63740 78085</p>
          </form>
        </div>
      </div>
    </section>
  </main>

  <a class="wa" data-wa="Hi TN Solar Solution, I have a question about solar." href="https://wa.me/916374078085" aria-label="{e('footer.wa')}">
    {WA_ICON}
  </a>

  <footer class="footer">
    <div>
      <strong>TN Solar Solution</strong>
      <p>{e('footer.about')}</p>
      <p>{e('footer.address')}<br><a href="tel:+916374078085">+91 63740 78085</a><br><a href="mailto:office@tnsolarsolution.com">office@tnsolarsolution.com</a></p>
    </div>
    <nav aria-label="{e('footer.solarFor')}">
      <h3>{e('footer.solarFor')}</h3>
      <a href="residential-solar/">{e('nav.homes')}</a>
      <a href="commercial-solar/">{e('nav.business')}</a>
      <a href="agricultural-solar/">{e('nav.farms')}</a>
    </nav>
    <nav aria-label="{e('footer.plan')}">
      <h3>{e('footer.plan')}</h3>
      <a href="subsidy/">{e('footer.guide')}</a>
      <a href="solar-calculator/">{e('footer.calc')}</a>
      <a href="price-transparency/">{e('nav.prices')}</a>
      <a href="faq/">{e('nav.faq')}</a>
    </nav>
    <nav aria-label="{e('footer.company')}">
      <h3>{e('footer.company')}</h3>
      <a href="about/">{e('footer.aboutUs')}</a>
      <a href="projects/">{e('nav.projects')}</a>
      <a href="contact/">{e('nav.contact')}</a>
      <a href="privacy/">{e('footer.privacy')}</a>
      <a href="terms/">{e('footer.terms')}</a>
    </nav>
    <p class="footer-base">© <span data-year>2026</span> TN Solar Solution. {e('footer.base')}</p>
  </footer>
</body>
</html>
'''


def path_get(obj, path):
    for k in path.split('.'):
        obj = obj[k]
    return obj


(ROOT / 'index.html').write_text(build('en'))
(ROOT / 'ta' / 'index.html').write_text(build('ta'))
print('built index.html and ta/index.html')
