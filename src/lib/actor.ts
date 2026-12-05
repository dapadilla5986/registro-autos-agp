import type { NextRequest } from 'next/server';

/**
 * Usuario autenticado. En producción Caddy hace basic_auth y reenvía el usuario en X-Remote-User
 * (y borra cualquier cabecera con ese nombre que mande el navegador). Sin cabecera: usuario compartido.
 */
export function getActor(req: NextRequest | Request): string {
  const u = req.headers.get('x-remote-user')?.trim();
  return u ? u.slice(0, 80) : 'usuario-compartido';
}

/** Texto para AuditLog.actor: "<usuario> vía <agente>". */
export const actorVia = (usuario: string, agente: string) => `${usuario} vía ${agente}`;
