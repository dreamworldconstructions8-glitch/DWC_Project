(() => {
  const host = document.querySelector('#google-reviews');
  if (!host) return;
  const googleLink = 'https://www.google.com/maps?cid=3696603795820715204';
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const link = (text) => {
    const node = element('a', 'btn btn-dark', text);
    node.href = googleLink;
    node.target = '_blank';
    node.rel = 'noopener noreferrer';
    return node;
  };
  const starValues = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };
  const loadReviews = () => fetch('/api/reviews')
    .then(response => { if (!response.ok) throw new Error('Reviews are not connected yet'); return response.json(); })
    .then(data => {
      host.replaceChildren();
      if (!data.reviews?.length) throw new Error('No reviews returned');
      data.reviews.forEach(review => {
        const card = element('article', 'google-review-card');
        const top = element('div', 'review-top');
        const name = review.reviewer?.displayName || 'Google customer';
        const avatar = element('div', 'reviewer-avatar', name.trim().slice(0, 1).toUpperCase());
        avatar.setAttribute('aria-hidden', 'true');
        if (review.reviewer?.profilePhotoUrl) {
          const image = document.createElement('img'); image.src = review.reviewer.profilePhotoUrl; image.alt = ''; image.className = 'reviewer-photo'; avatar.replaceChildren(image);
        }
        const details = element('div', 'reviewer-details');
        details.append(element('strong', '', name), element('span', '', review.updateTime ? new Date(review.updateTime).toLocaleDateString() : 'Google review'));
        top.append(avatar, details, element('span', 'google-wordmark', 'Google'));
        const stars = element('div', 'review-stars', '★'.repeat(Math.max(0, Math.min(5, starValues[review.starRating] || Number(review.starRating) || 0))));
        stars.setAttribute('aria-label', `${review.starRating || 0} out of 5 stars`);
        const copy = element('div', 'review-copy');
        if (review.comment) copy.append(element('p', '', review.comment));
        else copy.append(element('p', '', 'This customer left a star rating.'));
        card.append(top, stars, copy);
        host.append(card);
      });
    })
    .catch(() => {
      host.replaceChildren(element('p', 'reviews-connect-note', 'Live reviews will appear here after the Google Business Profile connection is configured.')); 
    });
  loadReviews();
  window.setInterval(loadReviews, 5 * 60 * 1000);
})();