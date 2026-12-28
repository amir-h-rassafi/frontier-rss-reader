"use strict";

// The hero drawing: one ridge per layer, height is stories per day, bright points are new stories.
(() => {
  const { el, DAY_MS } = window.FrontierUI;
  const DAYS = 14;
  const STEPS = 9; // contour lines from one layer to the next
  const INTRO_MS = 1400;
  const INTRO_KEY = "frontierIntro";

  function playedToday() {
    const today = new Date().toDateString();
    try {
      const played = localStorage.getItem(INTRO_KEY) === today;
      localStorage.setItem(INTRO_KEY, today);
      return played;
    } catch {
      return true;
    }
  }

  function dailyCounts(stories, layerId, end) {
    const counts = new Array(DAYS).fill(0);
    for (const story of stories) {
      const age = Math.floor((end - story.timestamp) / DAY_MS);
      if (story.layer === layerId && age >= 0 && age < DAYS) {
        counts[DAYS - 1 - age] += 1;
      }
    }
    return counts;
  }

  // Height at a fractional day: each day's count spreads into a smooth peak.
  function heightAt(counts, day) {
    let sum = 0;
    for (let i = Math.max(0, Math.floor(day) - 2); i <= Math.min(DAYS - 1, Math.ceil(day) + 2); i += 1) {
      sum += Math.sqrt(counts[i]) * Math.exp(-((day - i) ** 2) / 0.32);
    }
    return sum;
  }

  // Fine texture, scaled by height so quiet days stay flat.
  function grain(x, row) {
    return Math.sin(x * 9.1 + row * 1.7) * 0.5 + Math.sin(x * 21.3 - row * 2.9) * 0.3 + Math.sin(x * 43.7 + row * 4.3) * 0.2;
  }

  function create(stories, layers, since, onOpen) {
    const end = new Date().setHours(24, 0, 0, 0);
    // Back to front, so the first layer (Models) stands in the foreground.
    const ridges = [...layers].reverse().map((layer) => ({ layer, counts: dailyCounts(stories, layer.id, end) }));
    const peak = Math.max(1, ...ridges.flatMap((r) => r.counts.map(Math.sqrt)));
    const fresh = stories.filter((s) => s.timestamp > since && end - s.timestamp < DAYS * DAY_MS);

    const canvas = el("canvas", { "aria-hidden": "true" });
    const labels = ridges.map(({ layer }) =>
      el(
        "button",
        {
          type: "button",
          class: "ridge",
          onclick: () => onOpen(layer.id),
          onmouseenter: () => focusRidge(layer.id),
          onmouseleave: () => focusRidge(null),
          onfocus: () => focusRidge(layer.id),
          onblur: () => focusRidge(null),
        },
        layer.label
      )
    );
    const readout = el("p", { class: "terrain-readout" });
    const time = el("time");
    const date = el("span");
    const now = el("div", { class: "now" }, time, date);
    const root = el("div", { class: "terrain" }, canvas, now, ...labels, readout);
    const caption = "Stories per day, last 14 days";
    readout.textContent = caption;

    let active = null;
    let pointerDay = null;
    let geometry = null;

    function focusRidge(id) {
      active = id;
      draw(1);
    }

    function measure() {
      const width = root.clientWidth;
      const height = root.clientHeight;
      const top = height * 0.5;
      const bottom = height - 44;
      const right = width - 178;
      const rowY = (r) => top + (bottom - top) * Math.pow(r / (ridges.length - 1), 1.12);
      return { width, height, right, rowY, amp: height * 0.3, dayX: (day) => ((day + 0.5) / DAYS) * right };
    }

    function nowX() {
      return Math.min(geometry.right, geometry.dayX(DAYS - (end - Date.now()) / DAY_MS - 0.5));
    }

    function tick() {
      const current = new Date();
      time.textContent = current.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }).replace(/\s?[AP]M$/i, "");
      time.dateTime = current.toISOString();
      date.textContent = current.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
    }

    function rowHeight(row, day) {
      const base = Math.min(ridges.length - 1, Math.floor(row));
      const t = row - base;
      const a = heightAt(ridges[base].counts, day);
      const b = t ? heightAt(ridges[base + 1].counts, day) : 0;
      const eased = t * t * (3 - 2 * t);
      const h = ((a * (1 - eased) + b * eased) * (1 - 0.62 * Math.sin(Math.PI * t))) / peak;
      return h * (1 + 0.1 * grain(day, row));
    }

    function draw(progress) {
      if (!root.isConnected || !root.clientWidth) {
        return;
      }
      geometry = measure();
      const { width, height, right, rowY, amp, dayX } = geometry;
      const scale = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
      }
      const ctx = canvas.getContext("2d");
      const css = getComputedStyle(root);
      const ink = css.getPropertyValue("color");
      const ground = css.getPropertyValue("background-color");
      const mark = css.getPropertyValue("outline-color");
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.lineJoin = "round";

      const last = ridges.length - 1;
      for (let line = 0; line <= last * STEPS; line += 1) {
        const row = line / STEPS;
        const isRidge = line % STEPS === 0;
        const id = isRidge ? ridges[row].layer.id : null;
        const baseY = rowY(row);
        // Lines rise from the back to the front during the intro.
        const rise = Math.min(1, Math.max(0, progress * 1.9 - (row / last) * 0.9));
        const grown = 1 - Math.pow(1 - rise, 3);
        const path = new Path2D();
        for (let x = 0; x <= right; x += 2) {
          const day = (x / right) * DAYS - 0.5;
          const y = baseY - rowHeight(row, day) * amp * (0.72 + 0.28 * (row / last)) * grown;
          if (x === 0) {
            path.moveTo(x, y);
          } else {
            path.lineTo(x, y);
          }
        }
        const fill = new Path2D(path);
        fill.lineTo(right, baseY + 40);
        fill.lineTo(0, baseY + 40);
        fill.closePath();
        ctx.fillStyle = ground;
        ctx.globalAlpha = 1;
        ctx.fill(fill);
        ctx.strokeStyle = active && id === active ? mark : ink;
        ctx.lineWidth = active && id === active ? 2.2 : isRidge ? 1.5 : 0.8;
        const depth = 0.45 + 0.55 * (row / last);
        ctx.globalAlpha = (isRidge ? 0.95 : 0.36) * depth * grown * (active && id !== active ? 0.45 : 1);
        ctx.stroke(path);
      }

      // Now: a line from the clock down to the axis.
      const x0 = Math.round(nowX()) + 0.5;
      now.style.left = `${x0}px`;
      ctx.globalAlpha = progress;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, now.offsetTop);
      ctx.lineTo(x0, now.offsetTop + (height - 40 - now.offsetTop) * progress);
      ctx.stroke();

      // New stories, placed at their own time on their layer's ridge.
      ctx.fillStyle = mark;
      for (const story of fresh) {
        const row = ridges.findIndex((r) => r.layer.id === story.layer);
        const day = Math.min(DAYS - 0.5, DAYS - (end - story.timestamp) / DAY_MS - 0.5);
        const x = dayX(day);
        const y = rowY(row) - rowHeight(row, day) * amp * (0.72 + 0.28 * (row / last));
        ctx.globalAlpha = 0.22 * progress;
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = progress;
        ctx.beginPath();
        ctx.arc(x, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      if (pointerDay !== null) {
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(dayX(pointerDay), height * 0.3);
        ctx.lineTo(dayX(pointerDay), height - 40);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      labels.forEach((label, i) => {
        label.style.top = `${rowY(i)}px`;
      });
    }

    function pointAt(event) {
      const box = root.getBoundingClientRect();
      const { right, rowY } = geometry;
      const x = event.clientX - box.left;
      if (x > right) {
        clearPoint();
        return;
      }
      const y = event.clientY - box.top;
      pointerDay = Math.min(DAYS - 1, Math.max(0, Math.floor((x / right) * DAYS)));
      const nearest = ridges.map((r, i) => [Math.abs(rowY(i) - 8 - y), r]).sort((a, b) => a[0] - b[0])[0][1];
      active = nearest.layer.id;
      const count = nearest.counts[pointerDay];
      const date = new Date(end - (DAYS - pointerDay) * DAY_MS + DAY_MS / 2);
      const day = date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
      readout.textContent = `${day}: ${count} ${count === 1 ? "story" : "stories"} in ${nearest.layer.label}`;
      draw(1);
    }

    function clearPoint() {
      if (pointerDay !== null) {
        pointerDay = null;
        active = null;
        readout.textContent = caption;
        draw(1);
      }
    }

    canvas.addEventListener("pointermove", pointAt);
    canvas.addEventListener("pointerleave", clearPoint);
    canvas.addEventListener("click", () => active && onOpen(active));

    tick();
    const clock = setInterval(() => {
      if (!root.isConnected) {
        clearInterval(clock);
        return;
      }
      const shown = time.textContent;
      tick();
      if (time.textContent !== shown) {
        draw(1);
      }
    }, 1000);

    // Once a day at most: a tab opened to get something done should not perform.
    let introPlayed = playedToday();
    const still = introPlayed || matchMedia("(prefers-reduced-motion: reduce)").matches;
    let started = 0;
    function intro(now) {
      started = started || now;
      const progress = Math.min(1, (now - started) / INTRO_MS);
      draw(progress);
      if (progress < 1 && root.isConnected) {
        requestAnimationFrame(intro);
      }
    }
    new ResizeObserver(() => {
      if (still || introPlayed) {
        draw(1);
      } else {
        introPlayed = true;
        requestAnimationFrame(intro);
      }
    }).observe(root);
    // Redraw with the new colors when the theme changes.
    new MutationObserver(() => draw(1)).observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return root;
  }

  window.FrontierTerrain = Object.freeze({ create });
})();
