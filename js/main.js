(() => {
  if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
    import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js').catch(() => {});
  }

  const siteHeader = document.getElementById('header');
  const headerInner = siteHeader ? siteHeader.querySelector('.header-inner') : null;
  const navToggle = document.getElementById('nav-toggle');
  const siteMenu = document.getElementById('site-menu');
  const navLinks = Array.from(document.querySelectorAll('.site-menu .nav-link'));
  const sections = Array.from(document.querySelectorAll('main section[id]'));
  const heroSection = document.getElementById('hero');
  const backToTopBtn = document.getElementById('back-to-top');

  const isPopoverOpen = (el) => {
    if (!el) return false;
    try {
      return el.matches(':popover-open') || el.classList.contains(':popover-open');
    } catch {
      return el.classList.contains(':popover-open');
    }
  };

  if (siteHeader && headerInner && navToggle && siteMenu) {
    let lastHeaderWidth = siteHeader.getBoundingClientRect().width;
    let rafId = null;

    const syncNavLayout = () => {
      const wasPopover = siteMenu.hasAttribute('popover');
      const wasOpen = wasPopover && isPopoverOpen(siteMenu);

      siteHeader.classList.add('is-measuring', 'is-wide');
      siteMenu.removeAttribute('popover');

      const fitsInline = headerInner.scrollWidth <= headerInner.clientWidth;

      if (fitsInline) {
        siteHeader.classList.add('is-wide');
        siteMenu.removeAttribute('popover');
        navToggle.setAttribute('aria-expanded', 'false');
      } else {
        siteHeader.classList.remove('is-wide');
        siteMenu.setAttribute('popover', 'auto');
        if (wasOpen && typeof siteMenu.showPopover === 'function') {
          try {
            siteMenu.showPopover();
          } catch {
          }
        }
        navToggle.setAttribute('aria-expanded', String(isPopoverOpen(siteMenu)));
      }

      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        siteHeader.classList.remove('is-measuring');
      });
    };

    syncNavLayout();

    siteMenu.addEventListener('toggle', (event) => {
      const open = event.newState === 'open';
      navToggle.setAttribute('aria-expanded', String(open));
    });

    navLinks.forEach((link) => {
      link.addEventListener('click', () => {
        if (!siteHeader.classList.contains('is-wide') && isPopoverOpen(siteMenu)) {
          if (typeof siteMenu.hidePopover === 'function') {
            siteMenu.hidePopover();
          }
        }
      });
    });

    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver((entries) => {
        const currentHeaderWidth = siteHeader.getBoundingClientRect().width;
        const isCurrentlyWide = siteHeader.classList.contains('is-wide');
        const menuResized = entries.some((entry) => entry.target === siteMenu);

        // Remeasure while collapsed only when growing or menu width shifts, avoiding thrash.
        if (isCurrentlyWide || currentHeaderWidth > lastHeaderWidth || menuResized) {
          syncNavLayout();
        }
        lastHeaderWidth = currentHeaderWidth;
      });
      ro.observe(siteHeader);
      ro.observe(siteMenu);
    } else {
      window.addEventListener('resize', syncNavLayout);
    }
  }

  const setActiveNavLink = (activeLink) => {
    navLinks.forEach((link) => {
      const isCurrent = link === activeLink;
      link.classList.toggle('target-current', isCurrent);
      link.setAttribute('aria-current', isCurrent ? 'true' : 'false');
    });
  };

  if (CSS.supports('scroll-target-group: auto')) {
    const syncAriaCurrent = () => {
      const currentLink = document.querySelector('.site-menu a:target-current');
      if (currentLink) {
        navLinks.forEach((link) => {
          link.setAttribute('aria-current', link === currentLink ? 'true' : 'false');
        });
      }
    };

    syncAriaCurrent();
    document.addEventListener('scrollend', syncAriaCurrent);
  } else if ('IntersectionObserver' in window && sections.length > 0) {
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute('id');
            const match = navLinks.find((link) => link.getAttribute('href') === `#${id}`);
            if (match) setActiveNavLink(match);
          }
        });
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 }
    );

    sections.forEach((section) => sectionObserver.observe(section));
  }

  if (heroSection && backToTopBtn) {
    let wasButtonFocused = false;

    const updateBackToTopVisibility = (shouldShow) => {
      const currentlyVisible = backToTopBtn.classList.contains('is-visible');
      if (shouldShow === currentlyVisible) return;

      if (!shouldShow && document.activeElement === backToTopBtn) {
        wasButtonFocused = true;
      }

      backToTopBtn.classList.toggle('is-visible', shouldShow);
      if (shouldShow) {
        backToTopBtn.removeAttribute('aria-hidden');
      } else {
        backToTopBtn.setAttribute('aria-hidden', 'true');
      }

      if (!shouldShow && wasButtonFocused) {
        wasButtonFocused = false;
        heroSection.focus({ preventScroll: true });
      }
    };

    // Recover focus to top landmark if hidden via keyboard scroll while focused.
    backToTopBtn.addEventListener('focusout', (event) => {
      if (
        !backToTopBtn.classList.contains('is-visible') &&
        event.relatedTarget === null
      ) {
        heroSection.focus({ preventScroll: true });
      }
    });

    backToTopBtn.addEventListener('click', (event) => {
      event.preventDefault();
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({
        top: 0,
        behavior: reduceMotion ? 'auto' : 'smooth',
      });
      heroSection.focus({ preventScroll: true });
    });

    const headerOffset = siteHeader ? Math.round(siteHeader.getBoundingClientRect().height) : 76;

    if ('IntersectionObserver' in window) {
      const heroObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries.at(-1);
          if (!entry) return;
          const scrolledPastHero = !entry.isIntersecting && entry.boundingClientRect.top < 0;
          updateBackToTopVisibility(scrolledPastHero);
        },
        {
          rootMargin: `-${headerOffset}px 0px 0px 0px`,
          threshold: 0,
        }
      );

      heroObserver.observe(heroSection);
    } else {
      const fallbackCheck = () => {
        const rect = heroSection.getBoundingClientRect();
        updateBackToTopVisibility(rect.bottom <= headerOffset);
      };
      fallbackCheck();
      window.addEventListener('scroll', fallbackCheck, { passive: true });
    }
  }
})();
