/* ============================================================
   surya.codes — portfolio behaviour
   Plain JavaScript, no libraries. The 3D parts:
   1. A rotating wireframe shape on a canvas in the hero.
   2. Cards that tilt in 3D towards the mouse.
   3. Sections that reveal with a rotateX tilt while scrolling.
   ============================================================ */

"use strict";

/* ---------- Small helpers ---------- */
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const hasFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/* ---------- Footer year ---------- */
document.getElementById("year").textContent = new Date().getFullYear();

/* ---------- Header shadow after scrolling ---------- */
const header = document.getElementById("siteHeader");
window.addEventListener("scroll", () => {
  header.classList.toggle("scrolled", window.scrollY > 10);
}, { passive: true });

/* ---------- Mobile menu ---------- */
const menuBtn = document.getElementById("menuBtn");
const mainNav = document.getElementById("mainNav");

function closeMenu() {
  mainNav.classList.remove("open");
  menuBtn.classList.remove("open");
  menuBtn.setAttribute("aria-expanded", "false");
  menuBtn.setAttribute("aria-label", "Open menu");
}

menuBtn.addEventListener("click", () => {
  const isOpen = mainNav.classList.toggle("open");
  menuBtn.classList.toggle("open", isOpen);
  menuBtn.setAttribute("aria-expanded", String(isOpen));
  menuBtn.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
});

/* Tapping any nav link closes the menu again */
mainNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", closeMenu);
});

/* ---------- FAQ accordion (only one answer open at a time) ---------- */
document.querySelectorAll(".faq-item").forEach((item) => {
  const button = item.querySelector(".faq-question");
  const answer = item.querySelector(".faq-answer");

  button.addEventListener("click", () => {
    const wasOpen = item.classList.contains("open");

    /* Close every item first */
    document.querySelectorAll(".faq-item.open").forEach((openItem) => {
      openItem.classList.remove("open");
      openItem.querySelector(".faq-answer").style.maxHeight = "0px";
      openItem.querySelector(".faq-question").setAttribute("aria-expanded", "false");
    });

    /* Then open this one, unless it was already open */
    if (!wasOpen) {
      item.classList.add("open");
      answer.style.maxHeight = answer.scrollHeight + "px";
      button.setAttribute("aria-expanded", "true");
    }
  });
});

/* ---------- Copy email button ---------- */
const copyBtn = document.getElementById("copyEmailBtn");
const copyFeedback = document.getElementById("copyFeedback");
const emailAddress = "codesurya.io@gmail.com";

copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(emailAddress);
    copyFeedback.textContent = "Email copied: " + emailAddress;
  } catch (error) {
    /* Clipboard API can be blocked; fall back to a temporary text box */
    const box = document.createElement("textarea");
    box.value = emailAddress;
    document.body.appendChild(box);
    box.select();
    document.execCommand("copy");
    box.remove();
    copyFeedback.textContent = "Email copied: " + emailAddress;
  }

  /* Clear the message after a few seconds */
  setTimeout(() => { copyFeedback.textContent = ""; }, 3500);
});

/* ---------- Scroll reveal with 3D tilt ---------- */
/* Elements start tilted back (see .reveal in style.css).
   When one enters the screen we add .visible and it settles flat. */
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("visible");
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));

/* ---------- 3D card tilt following the mouse ---------- */
/* Only on devices with a real mouse, so touch screens never get
   a stuck tilt. The card rotates towards the cursor; inner text
   uses translateZ in CSS so it floats above the card surface. */
if (hasFinePointer && !prefersReducedMotion) {
  document.querySelectorAll(".project-card, .skill-card").forEach((card) => {
    card.addEventListener("mousemove", (event) => {
      const rect = card.getBoundingClientRect();
      /* Cursor position inside the card, from -0.5 to 0.5 */
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;

      /* Short transition while tilting, so it tracks the mouse closely */
      card.style.transition = "transform 0.12s ease-out, border-color 0.25s ease";
      card.style.transform =
        "perspective(1100px) rotateX(" + (-y * 8).toFixed(2) + "deg)" +
        " rotateY(" + (x * 10).toFixed(2) + "deg) translateY(-4px)";
    });

    card.addEventListener("mouseleave", () => {
      /* Smoothly settle back to flat */
      card.style.transition = "transform 0.5s ease, border-color 0.25s ease";
      card.style.transform = "";
    });
  });
}

/* ---------- Custom cursor dot (desktop mouse only) ---------- */
if (hasFinePointer && !prefersReducedMotion) {
  const dot = document.createElement("div");
  dot.className = "cursor-dot";
  document.body.appendChild(dot);

  window.addEventListener("mousemove", (event) => {
    dot.style.left = event.clientX + "px";
    dot.style.top = event.clientY + "px";
  }, { passive: true });

  /* The ring grows over anything clickable */
  document.querySelectorAll("a, button").forEach((el) => {
    el.addEventListener("mouseenter", () => dot.classList.add("grow"));
    el.addEventListener("mouseleave", () => dot.classList.remove("grow"));
  });
}

/* ============================================================
   3D hero shape on canvas
   How it works, step by step:
   1. We define the 12 corner points (vertices) of an
      icosahedron — a 20-faced shape — in 3D space (x, y, z).
   2. Every frame we rotate each point around the X and Y axes
      using simple trigonometry (sin and cos).
   3. We flatten 3D to 2D with a perspective divide: points
      closer to the viewer (bigger z) are drawn larger and
      further from the centre. That is what makes it look 3D.
   4. Lines (edges) connect the corners. Lines nearer to the
      viewer are drawn brighter, which adds depth.
   The mouse gently steers the rotation on desktop; on mobile
   the shape simply keeps turning on its own.
   ============================================================ */
(function heroShape() {
  const stage = document.getElementById("heroStage");
  const canvas = document.getElementById("heroCanvas");
  if (!stage || !canvas) return;

  const ctx = canvas.getContext("2d");

  /* The 12 vertices of an icosahedron, built from the golden ratio */
  const t = (1 + Math.sqrt(5)) / 2;
  const rawPoints = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]
  ];

  /* Normalise so every point sits on a sphere of radius 1 */
  const points = rawPoints.map(([x, y, z]) => {
    const length = Math.sqrt(x * x + y * y + z * z);
    return [x / length, y / length, z / length];
  });

  /* Edges: connect every pair of points that are close together.
     For an icosahedron the nearest neighbours are the real edges. */
  const edges = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const dx = points[i][0] - points[j][0];
      const dy = points[i][1] - points[j][1];
      const dz = points[i][2] - points[j][2];
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (distance < 1.1) edges.push([i, j]);
    }
  }

  let width = 0;
  let height = 0;

  /* Size the canvas to its box. Pixel ratio is capped at 2 so
     phones do not waste battery drawing extra pixels. */
  function resize() {
    const rect = stage.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  /* Rotation state. The mouse sets a target; the shape eases
     towards it, which feels smooth instead of jumpy. */
  let angleX = 0.5;
  let angleY = 0.6;
  let targetX = 0.5;
  let targetY = 0.6;
  let mouseInside = false;

  if (hasFinePointer) {
    stage.addEventListener("mousemove", (event) => {
      const rect = stage.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      targetY = 0.6 + x * 1.6;
      targetX = 0.5 + y * 1.1;
      mouseInside = true;
    });
    stage.addEventListener("mouseleave", () => { mouseInside = false; });
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);

    const centreX = width / 2;
    const centreY = height / 2;
    const radius = Math.min(width, height) * 0.36;
    const camera = 3.2; /* how far the viewer sits from the shape */

    const sinX = Math.sin(angleX), cosX = Math.cos(angleX);
    const sinY = Math.sin(angleY), cosY = Math.cos(angleY);

    /* Rotate every point, then project it onto the 2D screen */
    const projected = points.map(([x, y, z]) => {
      /* Rotate around the Y axis (left-right spin) */
      let rx = x * cosY + z * sinY;
      let rz = -x * sinY + z * cosY;
      /* Rotate around the X axis (up-down tilt) */
      let ry = y * cosX - rz * sinX;
      rz = y * sinX + rz * cosX;

      /* Perspective divide: nearer points appear bigger */
      const scale = camera / (camera - rz);
      return {
        x: centreX + rx * radius * scale,
        y: centreY + ry * radius * scale,
        z: rz
      };
    });

    /* Draw the edges, brighter when closer to the viewer */
    edges.forEach(([a, b]) => {
      const depth = (projected[a].z + projected[b].z) / 2; /* -1 far, 1 near */
      const alpha = 0.18 + (depth + 1) * 0.34;
      ctx.strokeStyle = "rgba(47, 191, 143, " + alpha.toFixed(3) + ")";
      ctx.lineWidth = depth > 0 ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.moveTo(projected[a].x, projected[a].y);
      ctx.lineTo(projected[b].x, projected[b].y);
      ctx.stroke();
    });

    /* Draw a small glowing dot on every corner */
    projected.forEach((p) => {
      const size = 2.2 + (p.z + 1) * 1.6;
      ctx.fillStyle = "rgba(244, 239, 230, " + (0.45 + (p.z + 1) * 0.27).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  /* Animation loop. It pauses when the hero is off-screen or
     the tab is hidden, so it never wastes battery. */
  let running = false;
  let heroVisible = true;

  function frame() {
    if (!running) return;

    if (!mouseInside) {
      /* Gentle auto-rotation when the mouse is not steering */
      targetY += 0.005;
      targetX = 0.5 + Math.sin(targetY * 0.6) * 0.22;
    }
    /* Ease towards the target rotation */
    angleX += (targetX - angleX) * 0.06;
    angleY += (targetY - angleY) * 0.06;

    draw();
    requestAnimationFrame(frame);
  }

  function updateRunning() {
    const shouldRun = heroVisible && !document.hidden && !prefersReducedMotion;
    if (shouldRun && !running) {
      running = true;
      requestAnimationFrame(frame);
    } else if (!shouldRun) {
      running = false;
    }
  }

  new IntersectionObserver((entries) => {
    heroVisible = entries[0].isIntersecting;
    updateRunning();
  }, { threshold: 0.05 }).observe(stage);

  document.addEventListener("visibilitychange", updateRunning);

  window.addEventListener("resize", () => {
    resize();
    if (prefersReducedMotion) draw(); /* keep the still frame correct */
  });

  resize();
  if (prefersReducedMotion) {
    draw(); /* One still frame, no animation */
  } else {
    updateRunning();
  }
})();
