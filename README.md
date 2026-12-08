# Sistema Bibliotecario

Taller individual CRUD REST · Microservicio 1: **Identidad y usuarios**,
con NestJS, TypeORM y PostgreSQL 17 en Docker.

## Avance

| Incremento | Estado |
|---|---|
| Entorno: Git (master, pruebas, desarrollo), PostgreSQL en Docker, esquema SQL | Listo |
| CRUD de persona | Listo |
| CRUD de rol | Pendiente |
| CRUD de usuario | Pendiente |
| CRUD de usuario_rol | Pendiente |

## Estructura

```
TallerIndividualCRUDREST/
├── backend/                       # NestJS + TypeORM
│   └── src/
│       ├── common/                # errores de PostgreSQL -> HTTP 409
│       ├── persona/
│       │   ├── dto/               # create-persona.dto.ts, update-persona.dto.ts
│       │   ├── entities/          # persona.entity.ts (tabla persona)
│       │   ├── persona.controller.ts
│       │   ├── persona.module.ts
│       │   └── persona.service.ts
│       ├── app.module.ts          # módulos y conexión TypeORM
│       └── main.ts                # arranque y ValidationPipe
├── database/
│   └── 01_schema.sql              # tablas persona, usuario, rol, usuario_rol
├── pruebas/
│   └── pruebas-rest.ps1           # pruebas con Invoke-RestMethod
├── .env                           # contraseña local (no se sube a Git)
├── .gitignore
├── docker-compose.yml
└── README.md
```

## Puesta en marcha

1. Crear `.env` en la raíz con `POSTGRES_PASSWORD=contraseña`.
2. Levantar PostgreSQL y crear las tablas:

```powershell
docker compose up -d
Get-Content database/01_schema.sql | docker compose exec -T postgres psql -U biblioteca -d biblioteca_db
```

3. Ejecutar el backend:

```powershell
cd backend
npm install
npm run start:dev
```

4. En otra terminal, desde la raíz: `powershell -ExecutionPolicy Bypass -File .\pruebas\pruebas-rest.ps1`

## Endpoints de persona

| Método | Ruta | Respuesta |
|---|---|---|
| POST | `/persona` | Crea una persona (400 si los datos no son válidos, 409 si la identificación ya existe) |
| GET | `/persona` | Lista las personas |
| GET | `/persona/:id` | Consulta una persona (404 si no existe) |
| PATCH | `/persona/:id` | Actualiza los campos enviados |
| DELETE | `/persona/:id` | Elimina la persona (409 si tiene un usuario asociado) |

## Ramas

`master` (estable) · `pruebas` (verificación) · `desarrollo` (trabajo diario)
