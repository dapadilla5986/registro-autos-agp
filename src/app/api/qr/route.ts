import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { errorInterno } from '@/lib/api';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get('token')?.trim();
    if (!token) return NextResponse.json({ success: false, error: 'Parámetro token requerido' }, { status: 400 });
    if (token.length > 200) return NextResponse.json({ success: false, error: 'Token demasiado largo' }, { status: 400 });

    const qrDataUrl = await QRCode.toDataURL(token, {
      width: 300,
      margin: 2,
      color: { dark: '#0A2540', light: '#FFFFFF' },
    });
    return NextResponse.json({ success: true, token, qrDataUrl });
  } catch (err) {
    return errorInterno('Error al generar QR', err);
  }
}
