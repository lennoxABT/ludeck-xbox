// === wall.js ===
// The website's stage: you stand inside a library, its covers turn around you, and they fly together into a
// number or into the letters of a name. The app's start page in small (static/js/src/scene.js).
//
// One WebGL canvas, one draw call: a tile is where it belongs plus an offset that springs back to nothing,
// so whatever it is told next, it goes on from where it is. The loop sleeps when nobody has touched the page
// for a while, and when the canvas is out of sight.
// globals: Wall (open, cells, glyphs)

const Wall = (() => {
    const TILE = 150, GAP = 12, RADIUS = 690, BACK = 260;       // the tunnel, in px at a stage 900px high
    const COLS = 26, ROWS = 11, SPARE = 3, FOCAL = 820;         // SPARE: rounds of tiles without a place, for letters
    const NEAR = 0.58;              // how much closer than the number a name stands
    const AWAKE = 30000;            // ms the tunnel goes on turning by itself after the last input
    const SIDE = 16;                // covers in a row of the picture they are all in
    const FLOATS = 7;               // x y z yaw size slot glow

    // The places of a number's tiles: as many as `most` allows, in a grid that fills `width` x `height`.
    // The finest grid that is not too many; what is left over goes where the digits' edges run through
    // a cell (`more`, the fullest first), so 247 games make a 247 of exactly 247 covers.
    // → { size, at: [[x, y]…] }, centred on 0,0, y upwards
    function cells(text, most, width, height, draw) {
        let best = null;
        for (let rows = 7; rows <= 44; rows++) {
            const { cols, on, more = [] } = draw(text, rows);
            if (on.length > most) break;
            best = { rows, cols, on: on.concat(more.slice(0, most - on.length)) };
        }
        if (!best) return { size: 0, at: [] };
        const { rows, cols, on } = best, size = Math.min(width / cols, height / rows);
        return { size, at: on.map(([c, r]) => [(c - (cols - 1) / 2) * size, ((rows - 1) / 2 - r) * size]) };
    }
    // The places of a name's tiles, letter by letter. A long name on a narrow stage takes two lines.
    // → { size, letters: [[[x, y]…]…] }
    function glyphs(text, width, height, draw) {
        const made = (rows) => [...text].map((ch) => (ch === ' ' ? { cols: 4, on: [] } : draw(ch, rows))), space = 1.5;
        const lay = (rows, breaks) => {
            const all = made(rows), lines = breaks ? [[0, breaks], [breaks, all.length]] : [[0, all.length]];
            const wide = lines.map(([a, b]) => all.slice(a, b).reduce((n, g) => n + g.cols + space, -space));
            const size = Math.min(width / Math.max(...wide, 1), height / (rows * (lines.length + (lines.length - 1) * 0.4))), step = rows * 1.4;
            const letters = lines.flatMap(([a, b], l) => {
                let x = -wide[l] / 2;
                return all.slice(a, b).map((g) => {
                    const at = g.on.map(([c, r]) => [(x + c + 0.5) * size, ((rows - 1) / 2 - r + ((lines.length - 1) / 2 - l) * step) * size]);
                    x += g.cols + space;
                    return at;
                });
            });
            return { size, letters };
        };
        const count = [...text].length, one = lay(count > 11 ? 8 : 10, 0);
        if (count < 7 || one.size > 5) return one;
        const gap = [...text].map((ch, i) => (ch === ' ' ? i + 1 : 0)).filter(Boolean).sort((a, b) => Math.abs(a - count / 2) - Math.abs(b - count / 2))[0];
        return lay(8, gap || Math.ceil(count / 2));
    }
    // Which cells of a grid `rows` high the text covers
    function raster(text, rows) {
        const S = 6, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
        const font = `700 ${rows * S / 0.727}px Inter, sans-serif`;       // 0.727: how tall Inter's digits are
        x.font = font;
        const m = x.measureText(text), wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, cols = Math.max(1, Math.round(wide / S));
        c.width = cols * S; c.height = rows * S;
        x.font = font;
        x.fillText(text, m.actualBoundingBoxLeft, rows * S);
        const px = x.getImageData(0, 0, c.width, c.height).data, on = [], more = [];
        for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
            let sum = 0;
            for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) sum += px[((r * S + a) * c.width + i * S + b) * 4 + 3];
            if (sum / (S * S) > 118) on.push([i, r]);
            else if (sum / (S * S) > 25) more.push([i, r, sum]);
        }
        return { cols, on, more: more.sort((a, b) => b[2] - a[2]) };
    }

    const VS = `#version 300 es
    in vec2 q; in vec4 at; in vec3 is;
    uniform vec2 res; uniform float focal, tilt;
    out vec2 p; flat out vec3 what; out float far;
    void main() {
        float s = sin(at.w), c = cos(at.w), sx = sin(tilt), cx = cos(tilt);
        vec3 v = at.xyz + vec3(c * q.x, q.y, s * q.x) * is.x;
        v = vec3(v.x, cx * v.y - sx * (v.z + ${BACK}.0), sx * v.y + cx * (v.z + ${BACK}.0) - ${BACK}.0);
        gl_Position = vec4(v.xy * focal * 2.0 / res, (-v.z - 40.0) / 4000.0 * -v.z, -v.z);
        p = q; what = is; far = -v.z;
    }`;
    const FS = `#version 300 es
    precision highp float;
    in vec2 p; flat in vec3 what; in float far;
    uniform sampler2D covers;
    out vec4 colour;
    void main() {
        const float side = ${SIDE}.0;
        vec2 d = abs(p) - (0.5 - 0.115);
        float edge = length(max(d, 0.0)) - 0.115, soft = fwidth(edge);
        float a = 1.0 - smoothstep(-soft, soft, edge);
        vec2 cell = vec2(mod(what.y, side), floor(what.y / side));
        vec2 t = (cell + clamp(vec2(p.x, -p.y) + 0.5, 0.012, 0.988)) / side;
        vec3 c = textureGrad(covers, t, dFdx(p) * vec2(1, -1) / side, dFdy(p) * vec2(1, -1) / side).rgb;
        c *= mix(1.0, 0.16, smoothstep(900.0, 2100.0, far)) * (1.0 + what.z * 0.45);
        if (a < 0.02) discard;
        colour = vec4(c, a);
    }`;

    // `sheets`: the covers in one picture, `count` of them, small and then (on a large screen) sharp.
    // → { ready, number(text), spell(text), burst() }, or null without WebGL
    function open(canvas, { sheets, count }) {
        const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
        if (!gl) return null;
        const program = gl.createProgram();
        for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
            const sh = gl.createShader(type);
            gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(program, sh);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn('Wall:', gl.getProgramInfoLog(program)); return null; }
        gl.useProgram(program);
        const u = (n) => gl.getUniformLocation(program, n), U = { res: u('res'), focal: u('focal'), tilt: u('tilt') };
        const total = COLS * ROWS * (1 + SPARE), buf = new Float32Array(total * FLOATS), quads = gl.createBuffer(), corner = gl.createBuffer();
        const attr = (name, size, stride, off, each) => { const l = gl.getAttribLocation(program, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(l, each); };
        gl.bindBuffer(gl.ARRAY_BUFFER, corner);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW);
        attr('q', 2, 0, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, quads);
        gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
        attr('at', 4, FLOATS * 4, 0, 1); attr('is', 3, FLOATS * 4, 16, 1);
        gl.enable(gl.DEPTH_TEST); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        gl.clearColor(3 / 255, 4 / 255, 6 / 255, 1);        // the page's own black (site.css)

        // ---- the covers ---------------------------------------------------------------
        let alive = true, texture = null;
        async function load(url) {
            const r = await fetch(url);
            if (!r.ok) throw new Error(r.status);
            const bmp = await createImageBitmap(await r.blob());
            if (!alive || bmp.width > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return;
            const t = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, t);
            for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texStorage2D(gl.TEXTURE_2D, 5, gl.RGBA8, bmp.width, bmp.height);
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
            gl.generateMipmap(gl.TEXTURE_2D);
            if (texture) gl.deleteTexture(texture);
            texture = t;
            bmp.close();
            wake();
        }
        const ready = load(sheets[0]);
        ready.then(() => { if (sheets[1] && innerWidth > 700) load(sheets[1]).catch(() => {}); }, () => {});

        // ---- the tiles ------------------------------------------------------------------
        // Each comes out of the dark to its place on the wall.
        const tiles = Array.from({ length: total }, (_, i) => {
            const ring = Math.floor(i / COLS) % ROWS;
            return { slot: i % count, ang: (i % COLS + (ring % 2) * 0.5) / COLS * Math.PI * 2, y: (ring - (ROWS - 1) / 2) * (TILE + GAP), spare: i >= COLS * ROWS,
                o: [(Math.random() - 0.5) * 2600, (Math.random() - 0.5) * 1800, -1400 - Math.random() * 1500, (Math.random() - 0.5) * 5, 0], v: [0, 0, 0, 0, 0],
                glow: 0, late: 0, k: 26 + Math.random() * 26, place: null, letter: null };
        });
        let form = null, letters = [], width = 0, height = 0, scale = 1, spin = 0, speed = 0, tx = 0, ty = 0, mx = 0, my = 0, lean = 0, said = '', typed = '';

        // Where a tile belongs now: [x, y, z, yaw, size]
        function home(t) {
            if (t.letter) return [t.letter[0] * NEAR, t.letter[1] * NEAR, -FOCAL * scale * NEAR, 0, t.letter[2] * NEAR];
            if (form) {
                if (t.place) return [t.place[0], t.place[1], -FOCAL * scale, 0, form.size * 0.93];
                return [Math.sin(t.ang) * 2600, t.y * 2.2, -2300 - 900 * Math.abs(Math.cos(t.ang)), 0, 0];
            }
            const a = t.ang + spin + tx;
            return [Math.sin(a) * RADIUS * scale, t.y * scale, (-Math.cos(a) * RADIUS - BACK) * scale, a, t.spare ? 0 : TILE * scale];
        }
        const now = (t) => home(t).map((v, i) => v + t.o[i]);
        const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
        // From here on somewhere else: it keeps its place, as an offset from the new one.
        const settle = (t, was) => { t.o = home(t).map((v, k) => (k === 3 ? turn(was[k] - v) : was[k] - v)); };
        const some = (far) => (Math.random() - 0.5) * far;

        // The covers fly together into a number; '' lets them go again.
        function number(text) {
            if (text === said) return;
            said = text;
            const was = tiles.map(now), narrow = width < 700;
            form = text ? cells(text, count, width * (narrow ? 0.86 : 0.7), height * 0.4, raster) : null;
            tiles.forEach((t) => { t.place = null; });
            if (form) {
                const pool = tiles.slice(0, count), free = pool.map((_, i) => i);
                for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
                form.at.forEach((at, i) => { pool[free[i]].place = at; });
            }
            tiles.forEach((t, i) => {
                settle(t, was[i]);
                t.late = Math.random() * (text ? 0.45 : 0.35);
                for (let k = 0; k < 3; k++) t.v[k] += some(900);
            });
            wake();
        }

        // A cover in sight, and where it is
        function onWall() {
            for (;;) { const t = tiles[Math.floor(Math.random() * COLS * ROWS)], h = home(t); if (Math.cos(h[3]) > 0.35) return [t, h.map((v, k) => v + t.o[k])]; }
        }
        function letGo(t, fast) {
            const was = now(t), a = Math.atan2(was[1], was[0]) + some(0.9);
            t.letter = null;
            settle(t, was);
            t.v = [Math.cos(a) * 2600 * fast, Math.sin(a) * 2000 * fast, (1500 + Math.random() * 1700) * fast, some(16) * fast, 0];
            t.k = 9 + Math.random() * 9;
            t.late = Math.random() * 0.05;
        }
        // Covers break out of the wall and form the letters of `text`. A letter that is there already only moves.
        function spell(text) {
            typed = text.toUpperCase();
            const made = glyphs(typed, width * 0.86, height * 0.34, raster), free = tiles.filter((t) => t.spare && !t.letter);
            letters.splice(made.letters.length).flat().forEach((t) => letGo(t, 0.5));
            made.letters.forEach((at, i) => {
                const mine = letters[i] || (letters[i] = []);
                mine.splice(at.length).forEach((t) => letGo(t, 0.5));
                at.forEach(([x, y], j) => {
                    let t = mine[j], was;
                    if (t) was = now(t);
                    else {
                        t = free.pop();
                        if (!t) return;
                        const [from, pose] = onWall();
                        mine.push(t);
                        t.slot = from.slot; was = pose;
                        t.v = [some(1300), some(900), 900 + Math.random() * 900, some(9), 0];
                        t.late = Math.random() * 0.1;
                        t.k = 120 + Math.random() * 90;
                    }
                    t.letter = [x, y, made.size * 0.94];
                    settle(t, was);
                });
            });
            speed -= 0.35;
            touch();
        }
        // The name is finished: it bursts, and the wall gets a spin.
        function burst() {
            if (!letters.length) return;
            letters.flat().forEach((t) => letGo(t, 1));
            letters = []; typed = ''; speed = -4.2;
            touch();
        }

        // ---- each frame -------------------------------------------------------------------
        let raf = 0, last = 0, touched = performance.now(), seen = true, drag = null;
        const touch = () => { touched = performance.now(); wake(); };
        function wake() { if (!raf && alive && seen && texture && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
        function frame(at) {
            raf = 0;
            if (!alive) return;
            const dt = last ? Math.min(0.034, (at - last) / 1000) : 0.016, near = (rate) => 1 - Math.exp(-dt * rate);
            last = at;
            const awake = at - touched < AWAKE && !form;
            speed += ((awake ? 0.075 : 0) - speed) * near(drag ? 14 : 1.6);
            spin += speed * dt;
            tx += (mx * 0.42 - tx) * near(3.2); ty += (my * 0.2 - ty) * near(3.2);
            const level = form ? 0 : ty;        // a number stands upright: the tunnel eases into that
            lean += (level - lean) * near(9);
            let busy = Math.abs(level - lean) > 0.0008 || Math.abs(speed) > 0.0005 || Math.abs(mx * 0.42 - tx) > 0.0008 || Math.abs(my * 0.2 - ty) > 0.0008, n = 0;
            for (const t of tiles) {
                if (t.late > 0) { t.late -= dt; busy = true; }
                else for (let k = 0; k < 5; k++) {
                    if (!t.o[k] && !t.v[k]) continue;
                    t.v[k] += (-t.k * t.o[k] - 2 * 0.82 * Math.sqrt(t.k) * t.v[k]) * dt;
                    t.o[k] += t.v[k] * dt;
                    if (Math.abs(t.o[k]) < (k === 3 ? 0.0006 : 0.08) && Math.abs(t.v[k]) < (k === 3 ? 0.004 : 0.6)) t.o[k] = t.v[k] = 0; else busy = true;
                }
                const glow = t.letter ? 0.5 : letters.length ? -1.55 : 0;       // the wall goes dark behind a name
                if (t.glow !== glow) { t.glow += (glow - t.glow) * near(12); if (Math.abs(glow - t.glow) < 0.01) t.glow = glow; busy = true; }
                const h = home(t), size = h[4] + t.o[4], z = h[2] + t.o[2];
                if (size < 1 || z > -60) continue;
                buf.set([h[0] + t.o[0], h[1] + t.o[1], z, h[3] + t.o[3], size, t.slot, t.glow], n++ * FLOATS);
            }
            gl.uniform1f(U.tilt, lean);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, n * FLOATS));
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
            canvas.dataset.tiles = n;
            if (busy || awake) wake();
        }

        // ---- the pointer: it steers, and turns the wall --------------------------------------
        const stage = canvas.parentElement;
        stage.addEventListener('pointermove', (e) => {
            touch();
            const b = canvas.getBoundingClientRect();
            if (e.pointerType !== 'touch') { mx = (e.clientX - b.left) / width * 2 - 1; my = (e.clientY - b.top) / height * 2 - 1; }
            if (!drag || !e.buttons) return;
            const by = e.clientX - drag.x;
            if (!form) { spin -= by * 0.0016; speed = -by * 0.0016 / Math.max(0.008, (e.timeStamp - drag.t) / 1000); }
            drag = { x: e.clientX, t: e.timeStamp };
        });
        stage.addEventListener('pointerleave', () => { mx = my = 0; touch(); });
        canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, t: e.timeStamp }; touch(); });
        for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => { drag = null; });

        function measure() {
            const b = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
            if (!b.width) return;
            width = canvas.clientWidth; height = canvas.clientHeight; scale = Math.max(0.55, height / 900);
            canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.uniform2f(U.res, width, height); gl.uniform1f(U.focal, FOCAL * scale);
            if (said) { const text = said; said = ''; number(text); }
            if (typed) spell(typed);
            wake();
        }
        new ResizeObserver(measure).observe(canvas);
        new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(canvas);
        document.addEventListener('visibilitychange', wake);
        canvas.addEventListener('webglcontextlost', () => { alive = false; canvas.dispatchEvent(new Event('gone', { bubbles: true })); });
        measure();
        return { ready, number, spell, burst };
    }

    return { open, cells, glyphs };
})();
