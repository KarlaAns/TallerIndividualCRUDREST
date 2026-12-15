import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

/**
 * Código de verificación de correo (OTP de seis dígitos).
 * El código nunca se guarda en texto plano: en la tabla verificacion_usuario
 * solo se almacena su resumen HMAC-SHA-256 calculado con OTP_PEPPER.
 * El vencimiento (10 min) y el máximo de intentos (5) se controlan en auth.service.ts.
 */
@Injectable()
export class CodigoService {
  private readonly pepper: string;

  constructor(config: ConfigService) {
    this.pepper = config.getOrThrow<string>('OTP_PEPPER');
  }

  /** Genera un código aleatorio criptográficamente seguro de seis dígitos (000000-999999). */
  generar(): string {
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  /** Resumen HMAC-SHA-256 en hexadecimal (64 caracteres) del código. */
  resumen(codigo: string): string {
    return createHmac('sha256', this.pepper).update(codigo).digest('hex');
  }

  /** Compara el código ingresado con el resumen guardado en tiempo constante. */
  coincide(codigo: string, resumen: string): boolean {
    if (!/^\d{6}$/.test(codigo) || !/^[a-f0-9]{64}$/.test(resumen)) return false;
    const esperado = Buffer.from(resumen, 'hex');
    const recibido = Buffer.from(this.resumen(codigo), 'hex');
    return timingSafeEqual(recibido, esperado);
  }
}
