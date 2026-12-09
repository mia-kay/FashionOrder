/**
 * Escapes regex metacharacters in user input to prevent regex injection
 * and unhandled syntax errors when querying with RegExp.
 */
function escapeRegex(string) {
  if (typeof string !== 'string') return '';
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { escapeRegex };

