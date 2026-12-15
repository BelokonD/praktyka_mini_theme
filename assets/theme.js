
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

  const url = `${root}cart?sections=main`;

  const response = await fetch(url, {
    headers: {
      Accept: 'application/json'
    }
  });

  const responseText = await response.text();

  console.log('Cart section request:', {
    url,
    status: response.status,
    statusText: response.statusText,
    response: responseText
  });

  if (!response.ok) {
    throw new Error(`Could not refresh cart section. HTTP ${response.status}`);
  }

  let sections;

  try {
    sections = JSON.parse(responseText);
  } catch (error) {
    throw new Error('Shopify returned invalid JSON for cart section.');
  }

  const html = sections.main;

  if (!html) {
    console.error('Sections response:', sections);
    throw new Error('Cart section HTML was not returned.');
  }

  const parser = new DOMParser();
  const documentFromHTML = parser.parseFromString(html, 'text/html');
  const updatedCart = documentFromHTML.querySelector('.main-cart');

  if (!updatedCart) {
    console.error('Returned HTML:', html);
    throw new Error('.main-cart was not found in returned HTML.');
  }

  currentCart.replaceWith(updatedCart);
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

    await refreshCartSection();

    document.dispatchEvent(new CustomEvent('cart:updated', {
      detail: { cart: result }
    }));

  } catch (error) {
    console.error('Cart update error:', error);
    alert(error.message);

  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = 'Update cart';
    }
  }
});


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
        const response = await fetch(
        `${window.Shopify?.routes?.root || '/'}cart/change.js`,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json'
            },
            body: JSON.stringify({
                id: key,
                quantity: 0
            })
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            result.description || result.message || 'Could not remove product.'
        );
    }

    await refreshCartSection();

    document.dispatchEvent(new CustomEvent('cart:updated', {
        detail: { cart: result }
    }));

  } catch (error) {
        console.error('Cart remove error:', error);
        alert(error.message);

        button.disabled = false;
        button.textContent = 'Remove';
    }
    });
});
