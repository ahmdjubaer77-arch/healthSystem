const NOTIFICATION_PREFERENCE_DEFAULTS = Object.freeze({
  bloodEmergency: true,
  healthReminders: true,
  accountSecurity: true,
  announcements: true,
})

const NOTIFICATION_CATEGORIES = Object.freeze([
  'bloodEmergency',
  'healthReminders',
  'accountSecurity',
  'announcements',
])

module.exports = {
  NOTIFICATION_PREFERENCE_DEFAULTS,
  NOTIFICATION_CATEGORIES,
}
