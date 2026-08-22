export const PORT = Number(process.env.PORT || 4000);
export const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
export const DATABASE_URL = process.env.DATABASE_URL || '';
export const DATABASE_REQUIRED = process.env.REQUIRE_DATABASE === 'true' || process.env.NODE_ENV === 'production';
export const DATABASE_SSL = process.env.DATABASE_SSL === 'true' || /[?&]sslmode=require(?:&|$)/i.test(DATABASE_URL);
