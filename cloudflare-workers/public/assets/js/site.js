/* Vaarivana — shared motion + interaction layer (no dependencies). */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- scroll progress + sticky masthead ---------- */
  var progress = document.getElementById('scroll-progress');
  var masthead = document.getElementById('masthead');

  function onScroll() {
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var pct = max > 0 ? (window.scrollY / max) * 100 : 0;
    if (progress) progress.style.width = pct.toFixed(2) + '%';
    if (masthead) masthead.classList.toggle('is-stuck', window.scrollY > 24);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- mobile nav ---------- */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('primary-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      nav.classList.toggle('is-open', !open);
    });
    nav.addEventListener('click', function (ev) {
      if (ev.target.tagName === 'A') {
        toggle.setAttribute('aria-expanded', 'false');
        nav.classList.remove('is-open');
      }
    });
  }

  /* ---------- scroll reveal ---------- */
  var revealables = document.querySelectorAll('[data-reveal]');
  if (revealables.length) {
    if (reduced || !('IntersectionObserver' in window)) {
      revealables.forEach(function (el) { el.classList.add('is-visible'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });
      revealables.forEach(function (el) { io.observe(el); });

      // Safety net: fast scrolling or an anchor jump can skip the observer.
      var revealPending = Array.prototype.slice.call(revealables);
      var revealSweep = function () {
        revealPending = revealPending.filter(function (el) {
          var rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight * 0.94) {
            el.classList.add('is-visible');
            io.unobserve(el);
            return false;
          }
          return true;
        });
      };
      window.addEventListener('scroll', revealSweep, { passive: true });
      window.addEventListener('resize', revealSweep);
      revealSweep();
    }
  }

  /* ---------- parallax on [data-parallax] ---------- */
  var parallaxEls = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));
  if (parallaxEls.length && !reduced) {
    var ticking = false;
    function applyParallax() {
      var vh = window.innerHeight;
      parallaxEls.forEach(function (el) {
        var rect = el.getBoundingClientRect();
        if (rect.bottom < -200 || rect.top > vh + 200) return;
        var speed = parseFloat(el.getAttribute('data-parallax')) || 0.12;
        var offset = (rect.top + rect.height / 2 - vh / 2) * speed * -1;
        el.style.setProperty('--py', offset.toFixed(1) + 'px');
      });
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { window.requestAnimationFrame(applyParallax); ticking = true; }
    }, { passive: true });
    applyParallax();
  }

  /* ---------- counters ---------- */
  var counters = document.querySelectorAll('[data-count-to]');
  if (counters.length) {
    var animate = function (el) {
      var target = parseFloat(el.getAttribute('data-count-to'));
      var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
      var prefix = el.getAttribute('data-prefix') || '';
      var suffix = el.getAttribute('data-suffix') || '';
      var thousands = el.getAttribute('data-format') === 'comma';
      var format = function (value) {
        var fixed = value.toFixed(decimals);
        if (!thousands) return fixed;
        var parts = fixed.split('.');
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        return parts.join('.');
      };
      if (reduced) {
        el.textContent = prefix + format(target) + suffix;
        return;
      }
      var start = null;
      var duration = 1500;
      function frame(ts) {
        if (start === null) start = ts;
        var p = Math.min((ts - start) / duration, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = prefix + format(target * eased) + suffix;
        if (p < 1) window.requestAnimationFrame(frame);
      }
      window.requestAnimationFrame(frame);
    };
    if ('IntersectionObserver' in window) {
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            animate(entry.target);
            cio.unobserve(entry.target);
          }
        });
      }, { threshold: 0.5 });
      counters.forEach(function (el) { cio.observe(el); });
    } else {
      counters.forEach(animate);
    }
  }

  /* ---------- accordion (amenities) ---------- */
  document.querySelectorAll('[data-accordion] .accordion__item.is-open .accordion__panel').forEach(function (panel) {
    panel.style.maxHeight = panel.scrollHeight + 'px';
  });
  document.querySelectorAll('[data-accordion] .accordion__trigger').forEach(function (trigger) {
    trigger.addEventListener('click', function () {
      var item = trigger.closest('.accordion__item');
      var panel = item.querySelector('.accordion__panel');
      var open = item.classList.contains('is-open');
      var group = trigger.closest('[data-accordion]');
      group.querySelectorAll('.accordion__item.is-open').forEach(function (other) {
        other.classList.remove('is-open');
        var p = other.querySelector('.accordion__panel');
        p.style.maxHeight = p.scrollHeight + 'px';
        var otherTrigger = other.querySelector('.accordion__trigger');
        if (otherTrigger) otherTrigger.setAttribute('aria-expanded', 'false');
        window.requestAnimationFrame(function () { p.style.maxHeight = '0px'; });
      });
      if (!open) {
        item.classList.add('is-open');
        panel.style.maxHeight = panel.scrollHeight + 'px';
        trigger.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* ---------- enquiry forms (client-side, per-page designs) ---------- */
  document.querySelectorAll('form[data-enquiry]').forEach(function (form) {
    var result = form.parentElement.querySelector('[data-enquiry-result]');

    var showSuccess = function (greeting) {
      if (!result) return;
      result.hidden = false;
      result.className = 'form-success';
      result.innerHTML = '<span class="form-success__mark" aria-hidden="true"></span>'
        + '<strong>' + (form.getAttribute('data-success-title') || 'Thank you') + '</strong>'
        + '<span>' + (form.getAttribute('data-success') || '').replace('{name}', greeting) + '</span>';
      result.setAttribute('role', 'status');
      form.hidden = true;
      result.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    var showError = function (message) {
      if (!result) return;
      result.hidden = false;
      result.className = 'form-alert';
      result.textContent = message;
    };

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();

      var missing = null;
      form.querySelectorAll('[required]').forEach(function (input) {
        if (!missing && !input.checkValidity()) missing = input;
      });

      if (missing) {
        missing.focus();
        form.classList.add('has-error');
        showError('Please complete the highlighted field before sending.');
        return;
      }

      form.classList.remove('has-error');
      var nameField = form.querySelector('[name="name"]');
      var greeting = nameField && nameField.value.trim() ? nameField.value.trim().split(' ')[0] : 'there';

      var action = form.getAttribute('action') || '';
      var postsElsewhere = action && action !== '#' && action !== '';

      if (!postsElsewhere) {
        showSuccess(greeting);
        return;
      }

      // A real endpoint is configured: send the data, then confirm.
      var payload = new FormData(form);
      fetch(action, { method: 'POST', body: payload, headers: { 'Accept': 'application/json' } })
        .then(function (res) {
          if (!res.ok) throw new Error('Request failed with status ' + res.status);
          showSuccess(greeting);
        })
        .catch(function () {
          showError('We could not send that just now. Please call the Vaarivana sales team on ' +
            (form.getAttribute('data-phone') || 'the number above') + '.');
        });
    });
  });

  /* ---------- EMI calculator (NRI page) ---------- */
  var calc = document.getElementById('emi-calc');
  if (calc) {
    var money = function (n) {
      var s = Math.round(n).toString();
      var out = '';
      var c = 0;
      for (var i = s.length - 1; i >= 0; i--) {
        out = s[i] + out;
        c++;
        if (c % 3 === 0 && i > 0) out = ',' + out;
      }
      return '₹' + out;
    };

    var runCalc = function () {
      var price = parseFloat(calc.querySelector('#emi-price').value) || 0;
      var rate = parseFloat(calc.querySelector('#emi-rate').value) || 0;
      var years = parseFloat(calc.querySelector('#emi-years').value) || 0;
      var months = years * 12;

      var monthly = 0;
      if (price > 0 && months > 0) {
        if (rate <= 0) {
          monthly = price / months;
        } else {
          var r = rate / 12 / 100;
          monthly = price * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
        }
      }

      var total = monthly * months;
      calc.querySelector('#emi-monthly').textContent = money(monthly);
      calc.querySelector('#emi-principal').textContent = money(price);
      calc.querySelector('#emi-interest').textContent = money(total - price);
      calc.querySelector('#emi-total').textContent = money(total);
    };

    calc.querySelectorAll('input').forEach(function (input) {
      input.addEventListener('input', runCalc);
    });
    runCalc();
  }

  /* ---------- tilt effect on [data-tilt] ---------- */
  var tiltEls = document.querySelectorAll('[data-tilt]');
  if (tiltEls.length && !reduced) {
    tiltEls.forEach(function (el) {
      el.addEventListener('mousemove', function (ev) {
        var r = el.getBoundingClientRect();
        var px = (ev.clientX - r.left) / r.width - 0.5;
        var py = (ev.clientY - r.top) / r.height - 0.5;
        el.style.transform = 'perspective(900px) rotateX(' + (-py * 7).toFixed(2) + 'deg) rotateY(' + (px * 9).toFixed(2) + 'deg) translateY(-4px)';
      });
      el.addEventListener('mouseleave', function () {
        el.style.transform = '';
      });
    });
  }

  /* ---------- magnetic buttons ---------- */
  var magnetic = document.querySelectorAll('[data-magnetic]');
  if (magnetic.length && !reduced) {
    magnetic.forEach(function (el) {
      el.addEventListener('mousemove', function (ev) {
        var r = el.getBoundingClientRect();
        var x = (ev.clientX - (r.left + r.width / 2)) * 0.25;
        var y = (ev.clientY - (r.top + r.height / 2)) * 0.35;
        el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      });
      el.addEventListener('mouseleave', function () { el.style.transform = ''; });
    });
  }

  /* ---------- horizontal rail scroll hint ---------- */
  var rail = document.querySelector('[data-rail]');
  if (rail) {
    var track = rail.querySelector('.rail__track');
    rail.addEventListener('wheel', function (ev) {
      if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX) && window.innerWidth > 760) {
        ev.preventDefault();
        track.scrollLeft += ev.deltaY;
      }
    }, { passive: false });
  }

  /* ---------- year stamp ---------- */
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
