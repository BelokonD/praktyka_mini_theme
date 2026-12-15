
document.addEventListener('DOMContentLoaded', () => {
  const root = window.Shopify?.routes?.root || '/';

  /**
   * Display accessible status message
   */
  function showMessage(form, message, isError = false) {
    let status = form.querySelector('.cart-status');

    if (!status) {
      status = document.createElement('p');
      status.className = 'cart-status';
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      form.appendChild(status);
    }

    status.textContent = message;
    status.style.color = isError ? '#b42318' : '#287a45';
  }

  /**
   * Add product to cart without page reload
   */
  document.addEventListener('submit', async (event) => {
    const form = event.target;

    if (
      !form.matches('form[action*="/cart/add"]') ||
      form.classList.contains('main-cart__form')
    ) {
      return;
    }

    // Leave dynamic checkout buttons to Shopify.
    if (
      event.submitter &&
      event.submitter.name !== 'add'
    ) {
      return;
    }

    event.preventDefault();

    const submitButton = event.submitter ||
      form.querySelector('[name="add"]');

    if (submitButton?.disabled) return;

    const originalText = submitButton?.textContent;

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Adding...';
    }

    try {
      const formData = new FormData(form);

      const response = await fetch(`${root}cart/add.js`, {
        method: 'POST',
        headers: {
          Accept: 'application/json'
        },
        body: formData
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.description || result.message || 'Could not add product.'
        );
      }

      showMessage(form, 'Product added to cart.');

      document.dispatchEvent(
        new CustomEvent('cart:updated', {
          detail: { item: result }
        })
      );

    } catch (error) {
      console.error('Cart add error:', error);
      showMessage(form, error.message, true);

    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = originalText || 'Add to cart';
      }
    }
  });

  /**
   * Update cart quantities
   */
  document.addEventListener('submit', async (event) => {
    const form = event.target;

    if (!form.matches('.main-cart__form')) return;

    // Do not intercept checkout.
    if (event.submitter?.name === 'checkout') return;

    event.preventDefault();

    const updates = {};

    form.querySelectorAll('[data-cart-key]').forEach((input) => {
      const key = input.dataset.cartKey;
      const quantity = Number.parseInt(input.value, 10);

      if (key) {
        updates[key] = Number.isNaN(quantity)
          ? 0
          : Math.max(0, quantity);
      }
    });

    const button = form.querySelector('[name="update"]');

    if (button) {
      button.disabled = true;
      button.textContent = 'Updating...';
    }

    try {
      const response = await fetch(`${root}cart/update.js`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({ updates })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.description || result.message || 'Could not update cart.'
        );
      }

      document.dispatchEvent(
        new CustomEvent('cart:updated', {
          detail: { cart: result }
        })
      );

      window.location.reload();

    } catch (error) {
      console.error('Cart update error:', error);
      alert(error.message);

      if (button) {
        button.disabled = false;
        button.textContent = 'Update cart';
      }
    }
  });

  /**
   * Remove product from cart
   */
  document.addEventListener('click', async (event) => {
    const button = event.target.closest('.main-cart__remove');

    if (!button) return;

    event.preventDefault();

    const key = button.dataset.cartKey;

    if (!key) {
      console.error('Cart item key is missing.');
      return;
    }

    button.disabled = true;
    button.textContent = 'Removing...';

    try {
      const response = await fetch(`${root}cart/change.js`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          id: key,
          quantity: 0
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.description || result.message || 'Could not remove product.'
        );
      }

      document.dispatchEvent(
        new CustomEvent('cart:updated', {
          detail: { cart: result }
        })
      );

      window.location.reload();

    } catch (error) {
      console.error('Cart remove error:', error);
      alert(error.message);

      button.disabled = false;
      button.textContent = 'Remove';
    }
  });

});
