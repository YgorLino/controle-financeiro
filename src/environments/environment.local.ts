// Só para desenvolvimento: aponta para o Supabase local (`supabase start`, Docker).
// A chave abaixo é a chave anon pública padrão do Supabase local, não a de produção.
// Uso: npx ng serve --configuration local
export const environment = {
  production: false,
  supabaseUrl: 'http://127.0.0.1:54321',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjLni43kdQwgnWNReilDMblYTn_I0',
  appName: 'Meus Pregos'
};
