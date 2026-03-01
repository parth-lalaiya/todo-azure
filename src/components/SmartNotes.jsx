import './SmartNotes.css';

// Regex patterns
const PHONE_REGEX = /(?:\+91[\s-]?\d{10}|0\d{10}|(?<![\d])\d{10}(?![\d]))/g;
const INSTAGRAM_REGEX = /https?:\/\/(?:www\.)?instagram\.com\/(?:p|reel|tv)\/[\w-]+\/?(?:\?[^\s]*)?\b/gi;
const URL_REGEX = /https?:\/\/[^\s]+/gi;

/**
 * Parse notes text into segments: plain text, phone numbers, Instagram links, and other URLs.
 */
function parseNotes(text) {
  if (!text) return [];

  // Combine all patterns with named groups
  const combined = new RegExp(
    `(${INSTAGRAM_REGEX.source})|(${PHONE_REGEX.source})|(${URL_REGEX.source})`,
    'gi'
  );

  const segments = [];
  let lastIndex = 0;

  for (const match of text.matchAll(combined)) {
    // Push plain text before this match
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }

    const value = match[0];

    if (match[1]) {
      // Instagram link
      segments.push({ type: 'instagram', value });
    } else if (match[2]) {
      // Phone number
      segments.push({ type: 'phone', value });
    } else if (match[3]) {
      // Generic URL
      segments.push({ type: 'url', value });
    }

    lastIndex = match.index + value.length;
  }

  // Push remaining text
  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return segments;
}

/**
 * Normalize a phone number to a tel: href.
 * Strips spaces/dashes and prepends +91 if it's a raw 10-digit number.
 */
function toTelHref(raw) {
  const digits = raw.replace(/[\s-]/g, '');
  if (digits.startsWith('+91')) return `tel:${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `tel:+91${digits.slice(1)}`;
  if (digits.length === 10) return `tel:+91${digits}`;
  return `tel:${digits}`;
}

/**
 * Extract Instagram post/reel ID from URL for embedding.
 */
function getInstagramId(url) {
  const match = url.match(/instagram\.com\/(?:p|reel|tv)\/([\w-]+)/);
  return match ? match[1] : null;
}

function InstagramEmbed({ url }) {
  const postId = getInstagramId(url);

  return (
    <div className="smart-instagram">
      <div className="smart-instagram-link" onClick={(e) => e.stopPropagation()}>
        <span className="instagram-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="2"/>
            <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="2"/>
            <circle cx="17.5" cy="6.5" r="1.5" fill="currentColor"/>
          </svg>
        </span>
        <a href={url} target="_blank" rel="noopener noreferrer" className="instagram-url">
          {url.length > 50 ? url.slice(0, 50) + '…' : url}
        </a>
      </div>
      {postId && (
        <div className="smart-instagram-embed" onClick={(e) => e.stopPropagation()}>
          <iframe
            src={`https://www.instagram.com/p/${postId}/embed`}
            width="100%"
            height="480"
            frameBorder="0"
            allowTransparency="true"
            allow="encrypted-media"
            title="Instagram post"
          />
        </div>
      )}
    </div>
  );
}

export default function SmartNotes({ text, className, onClick }) {
  if (!text) {
    return (
      <p className={`${className || ''} empty`} onClick={onClick}>
        Click to add notes...
      </p>
    );
  }

  const segments = parseNotes(text);

  return (
    <div className={className || ''} onClick={onClick}>
      {segments.map((seg, i) => {
        switch (seg.type) {
          case 'phone':
            return (
              <a
                key={i}
                href={toTelHref(seg.value)}
                className="smart-phone-link"
                onClick={(e) => e.stopPropagation()}
                title={`Call ${seg.value}`}
              >
                <span className="phone-icon">📞</span>
                {seg.value}
              </a>
            );

          case 'instagram':
            return <InstagramEmbed key={i} url={seg.value} />;

          case 'url':
            return (
              <a
                key={i}
                href={seg.value}
                target="_blank"
                rel="noopener noreferrer"
                className="smart-url-link"
                onClick={(e) => e.stopPropagation()}
              >
                {seg.value.length > 60 ? seg.value.slice(0, 60) + '…' : seg.value}
              </a>
            );

          default:
            return <span key={i}>{seg.value}</span>;
        }
      })}
    </div>
  );
}
