(() => {
  "use strict";

  const config = window.OKYAY_CONFIG || { contact: {}, services: [] };
  const serviceList = document.querySelector(".service-list");
  const hero = document.querySelector(".hero");
  const contactLinks = document.querySelector(".contact-links");
  const year = document.querySelector("[data-year]");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  if (year) year.textContent = String(new Date().getFullYear());

  if (serviceList && Array.isArray(config.services)) {
    serviceList.replaceChildren();
    config.services.forEach((service) => {
      if (typeof service !== "string" || !service.trim()) return;
      const item = document.createElement("li");
      item.textContent = service;
      serviceList.append(item);
    });
  }

  const contactItems = [
    { key: "email", label: "E-posta", href: (value) => `mailto:${value}`, external: false },
    { key: "instagram", label: "Instagram", href: (value) => safeExternalUrl(value), external: true },
    { key: "whatsapp", label: "WhatsApp", href: (value) => safeWhatsAppUrl(value), external: true },
    { key: "linkedin", label: "LinkedIn", href: (value) => safeExternalUrl(value), external: true }
  ];

  if (contactLinks) {
    contactItems.forEach((item) => {
      const value = config.contact && typeof config.contact[item.key] === "string" ? config.contact[item.key].trim() : "";
      if (!value) return;
      const href = item.href(value);
      if (!href) return;
      const link = document.createElement("a");
      const label = document.createElement("span");
      const arrow = document.createElement("span");
      link.className = "contact-link";
      link.href = href;
      if (item.external) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      label.textContent = item.label;
      arrow.className = "contact-link__arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "↗";
      link.append(label, arrow);
      contactLinks.append(link);
    });
    contactLinks.hidden = contactLinks.childElementCount === 0;
  }

  initOrb(reducedMotion);
  initNotify(reducedMotion);
  if (finePointer.matches && !reducedMotion.matches) initPointerMotion();

  function initNotify(motionPreference) {
    const trigger = document.querySelector("[data-notify-trigger]");
    const burst = document.querySelector("[data-pixel-burst]");
    const form = document.querySelector("[data-notify-form]");
    const email = document.querySelector("#notify-email");
    const submit = document.querySelector("[data-notify-submit]");
    const status = document.querySelector("[data-notify-status]");
    const widgetContainer = document.querySelector("[data-turnstile-widget]");
    const widgetStatus = document.querySelector("[data-turnstile-status]");
    const honeypot = form && form.querySelector('input[name="website"]');
    if (!trigger || !burst || !form || !email || !submit || !status || !widgetContainer || !widgetStatus || !honeypot) return;

    trigger.disabled = false;
    const endpoint = getNotificationEndpoint(config.notificationEndpoint);
    const siteKey = typeof config.turnstileSiteKey === "string" ? config.turnstileSiteKey.trim() : "";
    let turnstileToken = "";
    let widgetId = null;
    let turnstileLoadStarted = false;
    let isSubmitting = false;
    let isSubmitted = false;
    email.disabled = false;
    updateSubmitState();

    for (let pixel = 0; pixel < 70; pixel += 1) {
      const piece = document.createElement("span");
      piece.setAttribute("aria-hidden", "true");
      burst.append(piece);
    }

    trigger.addEventListener("click", () => {
      if (trigger.classList.contains("is-exploding")) return;
      trigger.setAttribute("aria-expanded", "true");
      trigger.disabled = true;
      if (motionPreference.matches) {
        revealForm();
        return;
      }
      trigger.classList.add("is-exploding");
      window.setTimeout(revealForm, 600);
    }, { once: true });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!email.reportValidity()) return;
      if (!endpoint) {
        status.textContent = "Kayıt altyapısı henüz hazır değil. Lütfen daha sonra yeniden deneyin.";
        return;
      }
      if (!turnstileToken) {
        widgetStatus.textContent = "Devam etmek için insan doğrulamasını tamamlayın.";
        widgetContainer.scrollIntoView({ behavior: motionPreference.matches ? "instant" : "smooth", block: "center" });
        return;
      }

      isSubmitting = true;
      updateSubmitState();
      email.disabled = true;
      status.textContent = "Bilgin güvenli şekilde gönderiliyor…";
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.value.trim(), turnstileToken, website: honeypot.value })
        });
        if (response.status === 503) {
          status.textContent = "Bildirim altyapısı henüz tamamlanmadı. Lütfen daha sonra yeniden deneyin.";
          email.disabled = false;
          return;
        }
        if (!response.ok) throw new Error("Notification request failed");
        form.reset();
        isSubmitted = true;
        status.textContent = "Teşekkürler! Çok yakında güzel şeylerden haberdar olacaksınız.";
        widgetStatus.textContent = "Kaydınız alındı.";
      } catch {
        status.textContent = "Şu an kaydedemedik. Lütfen biraz sonra yeniden deneyin.";
        email.disabled = false;
        turnstileToken = "";
        if (window.turnstile && widgetId !== null) window.turnstile.reset(widgetId);
        widgetStatus.textContent = "Güvenlik doğrulamasını yenileyin.";
      } finally {
        isSubmitting = false;
        updateSubmitState();
      }
    });

    email.addEventListener("input", updateSubmitState);

    function updateSubmitState() {
      submit.disabled = isSubmitting || isSubmitted || !email.value.trim() || !email.checkValidity();
    }

    function loadTurnstile() {
      if (turnstileLoadStarted) return;
      turnstileLoadStarted = true;
      if (!siteKey) {
        widgetStatus.textContent = "İnsan doğrulaması için Turnstile site anahtarı bekleniyor.";
        return;
      }
      if (window.turnstile) {
        renderTurnstile();
        return;
      }
      widgetStatus.textContent = "İnsan doğrulaması yükleniyor.";
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.onload = renderTurnstile;
      script.onerror = () => { widgetStatus.textContent = "Doğrulama yüklenemedi. Sayfayı yenileyip tekrar deneyin."; };
      document.head.append(script);
    }

    function renderTurnstile() {
      if (!window.turnstile || widgetId !== null) return;
      try {
        widgetId = window.turnstile.render(widgetContainer, {
          sitekey: siteKey,
          theme: "dark",
          size: "flexible",
          action: "new_registration",
          callback: (token) => {
            turnstileToken = token;
            widgetStatus.textContent = "İnsan doğrulaması tamamlandı.";
          },
          "expired-callback": () => {
            turnstileToken = "";
            widgetStatus.textContent = "Doğrulama süresi doldu. Lütfen yeniden doğrulayın.";
          },
          "error-callback": () => {
            turnstileToken = "";
            widgetStatus.textContent = "Doğrulama tamamlanamadı. Lütfen yeniden deneyin.";
          }
        });
        widgetStatus.textContent = "İnsan doğrulamasını tamamlayın.";
      } catch {
        widgetStatus.textContent = "Doğrulama yüklenemedi. Sayfayı yenileyip tekrar deneyin.";
      }
    }

    function revealForm() {
      trigger.hidden = true;
      form.hidden = false;
      if (hero) hero.classList.add("hero--notify-open");
      loadTurnstile();
      if (!email.disabled) email.focus();
    }
  }

  function getNotificationEndpoint(value) {
    if (typeof value !== "string" || !value.trim()) return "";
    try {
      const endpoint = new URL(value, window.location.href);
      const isSecure = endpoint.protocol === "https:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
      return isSecure && endpoint.origin === window.location.origin ? endpoint.href : "";
    } catch {
      return "";
    }
  }

  function safeExternalUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" ? url.href : "";
    } catch {
      return "";
    }
  }

  function safeWhatsAppUrl(value) {
    if (/^https:\/\/wa\.me\/[0-9]+(?:\?.*)?$/i.test(value)) return value;
    const phone = value.replace(/[^0-9]/g, "");
    return phone ? `https://wa.me/${phone}` : "";
  }

  function initPointerMotion() {
    const pip = document.querySelector("[data-cursor]");
    if (!pip) return;
    let pipMotion;

    window.addEventListener("pointermove", (event) => {
      const wasVisible = pip.classList.contains("is-visible");
      const pipBounds = pip.getBoundingClientRect();
      const fromX = wasVisible ? pipBounds.x : event.clientX - 2.5;
      const fromY = wasVisible ? pipBounds.y : event.clientY - 2.5;
      if (pipMotion) pipMotion.cancel();
      pipMotion = pip.animate([
        { transform: `translate3d(${fromX}px, ${fromY}px, 0)` },
        { transform: `translate3d(${event.clientX - 2.5}px, ${event.clientY - 2.5}px, 0)` }
      ], { duration: 100, fill: "forwards", easing: "cubic-bezier(.22, 1, .36, 1)" });
      pip.classList.add("is-visible");
    }, { passive: true });

    window.addEventListener("pointerleave", () => {
      pip.classList.remove("is-visible");
    }, { passive: true });

    document.querySelectorAll(".contact-link").forEach((link) => {
      let magneticMotion;
      link.addEventListener("pointermove", (event) => {
        const bounds = link.getBoundingClientRect();
        const x = (event.clientX - bounds.left - bounds.width / 2) * .12;
        const y = (event.clientY - bounds.top - bounds.height / 2) * .12;
        if (magneticMotion) magneticMotion.cancel();
        magneticMotion = link.animate([{ translate: `${x}px ${y}px` }], { duration: 160, fill: "forwards", easing: "ease-out" });
      });
      link.addEventListener("pointerleave", () => { if (magneticMotion) magneticMotion.cancel(); });
    });
  }

  function initOrb(motionPreference) {
    const canvas = document.querySelector("[data-orb]");
    const context = canvas && canvas.getContext("2d", { alpha: true });
    if (!canvas || !context) return;

    const smallScreen = window.matchMedia("(max-width: 600px)");
    const pointer = { x: -10_000, y: -10_000, active: false };
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let frame = 0;
    let startTime = 0;
    let visible = true;
    let lineCount = smallScreen.matches ? 88 : 240;

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      lineCount = smallScreen.matches ? 88 : 240;
      draw(0);
      if (!motionPreference.matches && visible) start();
    };

    const draw = (time) => {
      if (!width || !height) return;
      const elapsed = motionPreference.matches ? 0 : time / 1000;
      const centerX = width * .5;
      const centerY = height * .5;
      const baseRadius = Math.min(width, height) * .345;
      const thickness = Math.min(width, height) * .112;
      const pointerX = pointer.x - centerX;
      const pointerY = pointer.y - centerY;
      const pointerReach = Math.min(width, height) * .3;

      context.clearRect(0, 0, width, height);
      context.lineWidth = smallScreen.matches ? .65 : .82;
      context.lineCap = "round";

      for (let line = 0; line < lineCount; line += 1) {
        const strand = (line / (lineCount - 1) - .5) * thickness;
        const phase = (line % 17) * .22;
        const hueStrength = .17 + ((line * 29) % 43) / 100;
        context.strokeStyle = `rgba(198, 255, 0, ${Math.min(.72, hueStrength)})`;
        context.beginPath();

        const steps = smallScreen.matches ? 70 : 104;
        for (let step = 0; step <= steps; step += 1) {
          const angle = (step / steps) * Math.PI * 2;
          const wave = Math.sin(angle * 3 + elapsed * .72 + phase) * 5.2 + Math.sin(angle * 7 - elapsed * .39 + phase * .7) * 2.4 + Math.sin(angle * 11 + elapsed * .24 + phase * .4) * 1.2;
          let radius = baseRadius + strand + wave;
          const pointX = Math.cos(angle) * radius;
          const pointY = Math.sin(angle) * radius;
          const dx = pointX - pointerX;
          const dy = pointY - pointerY;
          const distance = Math.hypot(dx, dy);
          if (pointer.active && distance < pointerReach) {
            const force = (1 - distance / pointerReach) ** 2;
            const bend = force * Math.min(width, height) * .058;
            radius += Math.sin(angle - Math.atan2(pointerY, pointerX)) * bend;
          }
          const x = centerX + Math.cos(angle + elapsed * .085) * radius;
          const y = centerY + Math.sin(angle + elapsed * .085) * radius;
          if (step === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.stroke();
      }
    };

    const animate = (time) => {
      frame = 0;
      if (!visible || motionPreference.matches) return;
      if (!startTime) startTime = time;
      draw(time - startTime);
      frame = window.requestAnimationFrame(animate);
    };

    const start = () => {
      if (frame || !visible || motionPreference.matches) return;
      frame = window.requestAnimationFrame(animate);
    };

    canvas.addEventListener("pointermove", (event) => {
      const bounds = canvas.getBoundingClientRect();
      pointer.x = event.clientX - bounds.left;
      pointer.y = event.clientY - bounds.top;
      pointer.active = true;
    }, { passive: true });
    canvas.addEventListener("pointerleave", () => { pointer.active = false; }, { passive: true });
    document.addEventListener("visibilitychange", () => {
      visible = document.visibilityState === "visible";
      if (visible) start();
      else if (frame) { window.cancelAnimationFrame(frame); frame = 0; }
    });
    motionPreference.addEventListener("change", () => {
      if (frame) { window.cancelAnimationFrame(frame); frame = 0; }
      draw(0);
      if (!motionPreference.matches) start();
    });
    smallScreen.addEventListener("change", resize);
    window.addEventListener("resize", resize, { passive: true });
    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
    resize();
    if (!motionPreference.matches) start();
  }
})();
