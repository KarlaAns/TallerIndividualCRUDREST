import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PersonaService } from './persona.service.js';
import { Persona } from './entities/persona.entity.js';
import { CreatePersonaDto } from './dto/create-persona.dto.js';
import { UpdatePersonaDto } from './dto/update-persona.dto.js';

// ---------------------------------------------------------------------------
// Repositorio simulado: sustituye al Repository<Persona> de TypeORM.
// Solo incluye los métodos que PersonaService usa realmente.
// ---------------------------------------------------------------------------
type FuncionMock = jest.Mock<(...args: any[]) => any>;
type RepositorioMock = {
  create: FuncionMock;
  save: FuncionMock;
  find: FuncionMock;
  findOneBy: FuncionMock;
  merge: FuncionMock;
  delete: FuncionMock;
};

// Error con el código que devuelve PostgreSQL (23505 = UNIQUE, 23503 = FOREIGN KEY)
const errorPostgres = (code: string) => Object.assign(new Error(`error ${code}`), { code });

describe('PersonaService', () => {
  let service: PersonaService;
  let repo: RepositorioMock;

  // Datos de ejemplo
  const id = '550e8400-e29b-41d4-a716-446655440000';
  const dto: CreatePersonaDto = {
    nombres: 'Ana',
    apellidos: 'Perez',
    identificacion: 'PRUEBA-001',
    correo: 'ana.prueba@example.com',
    telefono: '0991234567',
  };
  const persona: Persona = { id_persona: id, ...dto, telefono: '0991234567', estado: true };

  beforeEach(async () => {
    // Mocks nuevos en cada caso para evitar contaminación entre pruebas
    repo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOneBy: jest.fn(),
      // merge copia los cambios sobre la entidad, igual que TypeORM
      merge: jest.fn((entidad: object, cambios: object) => Object.assign(entidad, cambios)),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PersonaService,
        { provide: getRepositoryToken(Persona), useValue: repo },
      ],
    }).compile();

    service = module.get<PersonaService>(PersonaService);
  });

  // ------------------------------------------------------------------ create
  describe('create', () => {
    it('C01: crea y guarda una persona', async () => {
      // ARRANGE
      repo.create.mockReturnValue(persona);
      repo.save.mockResolvedValue(persona);

      // ACT
      const resultado = await service.create(dto);

      // ASSERT
      expect(repo.create).toHaveBeenCalledWith(dto);
      expect(repo.save).toHaveBeenCalledWith(persona);
      expect(resultado).toEqual(persona);
    });

    it('C02: rechaza una identificación repetida con ConflictException', async () => {
      // ARRANGE
      repo.create.mockReturnValue(persona);
      repo.save.mockRejectedValue(errorPostgres('23505'));

      // ACT
      const promesa = service.create(dto);

      // ASSERT
      await expect(promesa).rejects.toThrow(ConflictException);
      await expect(promesa).rejects.toThrow(
        'Ya existe una persona con identificación PRUEBA-001',
      );
    });

    it('C03: propaga un error inesperado de la base de datos', async () => {
      // ARRANGE
      const falloConexion = new Error('conexión perdida');
      repo.create.mockReturnValue(persona);
      repo.save.mockRejectedValue(falloConexion);

      // ACT
      const promesa = service.create(dto);

      // ASSERT
      await expect(promesa).rejects.toBe(falloConexion);
    });
  });

  // ----------------------------------------------------------------- findAll
  describe('findAll', () => {
    it('C04: lista las personas ordenadas por apellidos y nombres', async () => {
      // ARRANGE
      const lista = [persona, { ...persona, id_persona: 'otro-id', identificacion: 'PRUEBA-002' }];
      repo.find.mockResolvedValue(lista);

      // ACT
      const resultado = await service.findAll();

      // ASSERT
      expect(repo.find).toHaveBeenCalledWith({ order: { apellidos: 'ASC', nombres: 'ASC' } });
      expect(resultado).toHaveLength(2);
      expect(resultado).toEqual(lista);
    });
  });

  // ----------------------------------------------------------------- findOne
  describe('findOne', () => {
    it('C05: devuelve la persona cuando el ID existe', async () => {
      // ARRANGE
      repo.findOneBy.mockResolvedValue(persona);

      // ACT
      const resultado = await service.findOne(id);

      // ASSERT
      expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: id });
      expect(resultado).toEqual(persona);
    });

    it('C06: rechaza un ID que no existe', async () => {
      // ARRANGE
      repo.findOneBy.mockResolvedValue(null);

      // ACT
      const promesa = service.findOne(id);

      // ASSERT
      await expect(promesa).rejects.toThrow(NotFoundException);
      await expect(promesa).rejects.toThrow(`Persona con id ${id} no encontrada`);
    });
  });

  // ------------------------------------------------------------------ update
  describe('update', () => {
    it('C07: actualiza el teléfono de una persona existente', async () => {
      // ARRANGE
      const cambios: UpdatePersonaDto = { telefono: '0987654321' };
      repo.findOneBy.mockResolvedValue({ ...persona });
      repo.save.mockImplementation(async (entidad) => entidad);

      // ACT
      const resultado = await service.update(id, cambios);

      // ASSERT
      expect(repo.merge).toHaveBeenCalledWith(expect.objectContaining({ id_persona: id }), cambios);
      expect(repo.save).toHaveBeenCalledTimes(1);
      expect(resultado).toEqual({ ...persona, telefono: '0987654321' });
    });

    it('C08: no actualiza si la persona no existe', async () => {
      // ARRANGE
      repo.findOneBy.mockResolvedValue(null);

      // ACT
      const promesa = service.update(id, { telefono: '0987654321' });

      // ASSERT
      await expect(promesa).rejects.toThrow(NotFoundException);
      expect(repo.merge).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  // ------------------------------------------------------------------ remove
  describe('remove', () => {
    it('C09: elimina una persona existente', async () => {
      // ARRANGE
      repo.findOneBy.mockResolvedValue(persona);
      repo.delete.mockResolvedValue({ affected: 1, raw: [] });

      // ACT
      const resultado = await service.remove(id);

      // ASSERT
      expect(repo.delete).toHaveBeenCalledWith({ id_persona: id });
      expect(resultado).toEqual({ mensaje: 'Persona eliminada', id_persona: id });
    });

    it('C10: no elimina una persona con usuario asociado (FK)', async () => {
      // ARRANGE
      repo.findOneBy.mockResolvedValue(persona);
      repo.delete.mockRejectedValue(errorPostgres('23503'));

      // ACT
      const promesa = service.remove(id);

      // ASSERT
      await expect(promesa).rejects.toThrow(ConflictException);
      await expect(promesa).rejects.toThrow(
        'No se puede eliminar: la persona tiene un usuario asociado',
      );
    });
  });
});
