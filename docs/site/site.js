// === site.js ===
// The start page: its stage stays while the page scrolls by, and the covers around you become a number.
// The page "Your Xbox dashboard": every letter of a gamertag is made of covers from the wall.
// Without WebGL, or with less motion asked for, both stand still: a picture of the wall, and the words on it.

(() => {
    const root = document.documentElement, all = (s) => [...document.querySelectorAll(s)], one = (s) => document.querySelector(s);
    const canvas = one('canvas'), sheets = document.currentScript.dataset.covers.split(' ');
    const still = () => { root.classList.remove('is-live'); };

    let wall = null;
    if (root.classList.contains('is-live')) {
        wall = Wall.open(canvas, { sheets, count: 247 });
        if (wall) wall.ready.then(() => canvas.classList.add('is-there'), still);
        canvas.addEventListener('gone', still);
    }
    if (!wall) still();

    // ---- the start page -----------------------------------------------------------------
    const stage = one('.stage');
    if (stage) {
        // Links with a gamertag used to lead here
        const tag = new URLSearchParams(location.search).get('tag');
        if (tag) { location.replace('dashboard/#tag=' + encodeURIComponent(tag)); return; }

        const say = one('.say'), shade = one('.shade'), life = one('.life');
        const soft = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
        const show = (el, share, rise) => { el.style.opacity = share; el.style.transform = `translateY(${rise}rem)`; el.style.visibility = share ? '' : 'hidden'; };
        const place = () => {
            if (!root.classList.contains('is-live')) { for (const el of [say, shade, life]) el.removeAttribute('style'); return; }
            const y = scrollY / innerHeight, there = soft(0.95, 1.25, y);
            show(say, 1 - soft(0.06, 0.42, y), y * -9);
            shade.style.opacity = 1 - soft(0.3, 0.7, y);
            wall.number(y > 0.5 ? '247' : '');
            show(life, there, (1 - there) * 2);
        };
        addEventListener('scroll', place, { passive: true });
        addEventListener('resize', place);
        // Its digits are drawn in the page's font
        if (wall) document.fonts.load('700 100px Inter').then(place, place); else place();

        for (const a of all('[data-then]')) a.addEventListener('click', () => {      // the download starts; here is what to do with it
            document.getElementById(a.dataset.then).scrollIntoView({ behavior: root.classList.contains('is-live') ? 'smooth' : 'auto' });
        });
        const video = one('video'), play = one('.trailer button');
        play.addEventListener('click', () => { video.controls = true; video.play(); play.hidden = true; });
    }

    // ---- a gamertag -------------------------------------------------------------------------
    const field = one('.ask input');
    if (field) {
        const box = one('.window'), name = one('.name b'), first = name.textContent, link = one('[data-link]');
        const clean = (s) => s.replace(/\s+/g, ' ').trimStart().slice(0, 15);
        let timer = 0;
        const put = (text) => { name.textContent = text; name.style.setProperty('--len', Math.max(6, [...text].length)); };
        // Typed to the end: the letters burst, the wall gets a spin, and the name stands in the middle.
        function done() {
            clearTimeout(timer);
            put(clean(field.value).trimEnd() || first);
            if (wall) wall.burst();
            setTimeout(() => box.classList.remove('is-typing'), 90);
        }
        function type() {
            const text = clean(field.value).trimEnd();
            clearTimeout(timer);
            if (!wall || !root.classList.contains('is-live')) { put(text || first); return; }
            box.classList.add('is-typing');
            wall.spell(text);
            timer = setTimeout(done, text ? 1100 : 0);
        }
        field.addEventListener('input', type);
        field.form.addEventListener('submit', (e) => { e.preventDefault(); done(); field.blur(); });
        put(first);

        // The name is behind a # in the link: that part of an address stays in the browser.
        const said = new URLSearchParams(location.hash.slice(1)).get('tag') || new URLSearchParams(location.search).get('tag');
        if (said) {
            field.value = clean(said);
            if (wall) Promise.all([wall.ready, document.fonts.load('700 100px Inter')]).then(() => setTimeout(type, 900), type); else type();
        }
        const label = link.textContent;
        link.addEventListener('click', async () => {
            const tag = clean(field.value).trimEnd(), url = location.origin + location.pathname + (tag ? '#tag=' + encodeURIComponent(tag) : '');
            try { await navigator.clipboard.writeText(url); } catch (e) { prompt(label, url); return; }
            link.textContent = link.dataset.done;
            setTimeout(() => { link.textContent = label; }, 1600);
        });
    }
})();
