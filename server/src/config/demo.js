// Demo accounts share a published password, so they only work when DEMO_MODE=true.
const DEMO_PASSWORD = 'demo1234';
const DEMO_EMAILS = ['admin', 'alice', 'bob', 'carol', 'dave'].map((name) => `${name}@oncalliq.demo`);

const isDemoMode = () => process.env.DEMO_MODE === 'true';
const isDemoEmail = (email) => DEMO_EMAILS.includes(email);
const isDisabledDemoAccount = (email) => isDemoEmail(email) && !isDemoMode();

module.exports = { DEMO_EMAILS, DEMO_PASSWORD, isDemoMode, isDemoEmail, isDisabledDemoAccount };
