import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

function setCorsHeaders(req, res) {
  const allowedOrigins = (process.env.FRONTEND_URL || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);
  const requestOrigin = req.headers.origin;

  if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', requestOrigin);
    res.setHeader('Vary', 'Origin');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

export default async function handler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Metodo no permitido' });
  }

  try {
    const { data: users, error } = await supabase
      .from('users')
      .select(`
        id,
        username,
        exp,
        disponible,
        user_sector (sector),
        user_zona (zona)
      `)
      .eq('disponible', true);

    if (error) throw error;

    const formattedUsers = (users || []).map(user => ({
      id: user.id,
      nombre: user.username,
      exp: user.exp,
      disponible: user.disponible,
      sectores: user.user_sector?.map(item => item.sector).join(',') || '',
      zonas: user.user_zona?.map(item => item.zona).join(',') || ''
    }));

    return res.status(200).json(formattedUsers);
  } catch (error) {
    console.error('Error:', error);
    return res.status(500).json({ error: 'Error al cargar usuarios' });
  }
}
