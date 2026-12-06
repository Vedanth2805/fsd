const env = require('../config/env');

/**
 * Returns the service date formatted as YYYY-MM-DD in the configured or local timezone.
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
function getServiceDate(date = new Date()) {
  const options = {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  };
  if (env.serviceTimezone) {
    options.timeZone = env.serviceTimezone;
  }
  // en-CA formats reliably as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', options).format(date);
}

module.exports = { getServiceDate };
