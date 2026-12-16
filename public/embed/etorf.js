/**
 * ETORF — Script embarquable
 * Usage :
 *   <div data-etorf-button="OFFER_ID" data-etorf-key="pk_live_xxx"></div>
 *   <script src="https://etorf.vercel.app/embed/etorf.js" async></script>
 */
(function () {
  'use strict';

  var ETORF_HOST = (function () {
    var scripts = document.getElementsByTagName('script');
    for (var i = scripts.length - 1; i >= 0; i--) {
      if (scripts[i].src && scripts[i].src.indexOf('/embed/etorf.js') !== -1) {
        try {
          var u = new URL(scripts[i].src);
          return u.origin;
        } catch (e) {
          // ignore
        }
      }
    }
    return 'https://etorf.vercel.app';
  })();

  function createButton(container, offerId, publicKey) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Payer avec ETORF';
    btn.style.cssText =
      'display:inline-flex;align-items:center;justify-content:center;gap:8px;' +
      'background:#0E7C66;color:#fff;border:none;border-radius:8px;' +
      'padding:12px 20px;font-size:15px;font-weight:600;cursor:pointer;' +
      'font-family:system-ui,-apple-system,sans-serif;' +
      'box-shadow:0 1px 3px rgba(0,0,0,0.1);transition:background 0.15s;';

    btn.addEventListener('mouseenter', function () {
      btn.style.background = '#0A5E4D';
    });
    btn.addEventListener('mouseleave', function () {
      btn.style.background = '#0E7C66';
    });

    btn.addEventListener('click', function () {
      btn.disabled = true;
      btn.textContent = 'Chargement...';

      fetch(ETORF_HOST + '/api/payment-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          offer_id: offerId,
          public_key: publicKey,
        }),
      })
        .then(function (res) {
          return res.json();
        })
        .then(function (data) {
          if (!data.success) {
            throw new Error(data.error || 'Erreur');
          }
          // Redirection vers la page de paiement hébergée
          window.location.href = ETORF_HOST + data.data.pay_url;
        })
        .catch(function (err) {
          btn.disabled = false;
          btn.textContent = 'Payer avec ETORF';
          alert('Impossible de lancer le paiement : ' + err.message);
        });
    });

    container.innerHTML = '';
    container.appendChild(btn);
  }

  function init() {
    var containers = document.querySelectorAll('[data-etorf-button]');
    containers.forEach(function (container) {
      var offerId = container.getAttribute('data-etorf-button');
      var publicKey = container.getAttribute('data-etorf-key');
      if (!offerId || !publicKey) {
        console.warn('ETORF: attributs data-etorf-button ou data-etorf-key manquants');
        return;
      }
      createButton(container, offerId, publicKey);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
