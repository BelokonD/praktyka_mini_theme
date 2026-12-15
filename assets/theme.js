
document.addEventListener('DOMContentLoaded', () => {
  const root = window.Shopify?.routes?.root || '/';

  /**
   * Shopify Cart API request
   */
  async function cartRequest(endpoint, data = null) {
    const options = {
      method: data ? 'POST' : 'GET',
      headers: {
        Accept: 'application/json'
      }
    };

    if (data) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(data);
    }

    const response = await fetch(`${root}cart/${endpoint}.js`, options);
    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.description || result.message || 'Cart request failed.'
      );
    }

    return result;
  }

  /**
   * Refresh cart section using Shopify Section Rendering API
   */
  async function refreshCartSection() {
    const currentCart = document.querySelector('.main-cart');

    if (!currentCart) return;

    const response = await fetch(`${root}cart?sections=main`, {
      headers: {
        Accept: 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error('Could not refresh cart.');
    }

    const sections = await response.json();
    const html = sections.main;

    if (!html) {
      throw new Error('Cart section HTML was not returned.');
    }

    const parser = new DOMParser();
    const documentFromHTML = parser.parseFromString(html, 'text/html');
    const updatedCart = documentFromHTML.querySelector('.main-cart');

    if (updatedCart) {
      currentCart.replaceWith(updatedCart);
    }
  }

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

      await refreshCartSection();

    } catch (error) {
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

    // Allow checkout to work normally.
    if (event.submitter?.name === 'checkout') return;

    event.preventDefault();

    const quantities = Array.from(
      form.querySelectorAll('[name="updates[]"]')
    ).map((input) => {
      const value = Number.parseInt(input.value, 10);
      return Number.isNaN(value) || value < 0 ? 0 : value;
    });

    const updateButton = form.querySelector('[name="update"]');

    if (updateButton) {
      updateButton.disabled = true;
      updateButton.textContent = 'Updating...';
    }

    try {
      await cartRequest('update', {
        updates: quantities
      });

      await refreshCartSection();

      document.dispatchEvent(
        new CustomEvent('cart:updated')
      );

    } catch (error) {
      showMessage(form, error.message, true);

      if (updateButton) {
        updateButton.disabled = false;
        updateButton.textContent = 'Update cart';
      }
    }
  });

  /**
   * Remove product from cart
   */
  document.addEventListener('click', async (event) => {
    const removeButton = event.target.closest('.main-cart__remove');

    if (!removeButton) return;

    event.preventDefault();

    const url = new URL(removeButton.href);
    const line = Number.parseInt(url.searchParams.get('line'), 10);

    if (!line) return;

    removeButton.textContent = 'Removing...';
    removeButton.setAttribute('aria-disabled', 'true');

    try {
      await cartRequest('change', {
        line,
        quantity: 0
      });

      await refreshCartSection();

      document.dispatchEvent(
        new CustomEvent('cart:updated')
      );

    } catch (error) {
      removeButton.textContent = 'Remove';
      removeButton.removeAttribute('aria-disabled');

      const form = document.querySelector('.main-cart__form');

      if (form) {
        showMessage(form, error.message, true);
      }
    }
  });
});
