import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { RolService } from './rol.service.js';
import { Rol } from './entities/rol.entity.js';
import { CreateRolDto } from './dto/create-rol.dto.js';
import { UpdateRolDto } from './dto/update-rol.dto.js';

type FuncionMock = jest.Mock<(...args: unknown[]) => unknown>;
type RepositorioMock = {
  create: FuncionMock;
  save: FuncionMock;
  find: FuncionMock;
  findOneBy: FuncionMock;
  merge: FuncionMock;
  delete: FuncionMock;
};

const errorPostgres = (code: string) => Object.assign(new Error(`error ${code}`), { code });

describe('RolService', () => {
  let service: RolService;
  let repo: RepositorioMock;

  const id = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
  const dto: CreateRolDto = { nombre: 'OPERADOR', descripcion: 'Atiende los préstamos' };
  const rol: Rol = { id_rol: id, nombre: 'OPERADOR', descripcion: 'Atiende los préstamos', estado: true };

  beforeEach(async () => {
    repo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOneBy: jest.fn(),
      merge: jest.fn((entidad: object, cambios: object) => Object.assign(entidad, cambios)),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [RolService, { provide: getRepositoryToken(Rol), useValue: repo }],
    }).compile();

    service = module.get<RolService>(RolService);
  });

  describe('create', () => {
    it('R01: crea y guarda un rol', async () => {
      // ARRANGE
      repo.create.mockReturnValue(rol);
      repo.save.mockResolvedValue(rol);

      // ACT
      const resultado = await service.create(dto);

      // ASSERT
      expect(repo.create).toHaveBeenCalledWith(dto);
      expect(repo.save).toHaveBeenCalledWith(rol);
      expect(resultado).toEqual(rol);
    });

    it('R02: rechaza un nombre de rol repetido con ConflictException', async () => {
      // ARRANGE
      repo.create.mockReturnValue(rol);
      repo.save.mockRejectedValue(errorPostgres('23505'));

      // ACT
      const promesa = service.create(dto);

      // ASSERT
      await expect(promesa).rejects.toThrow(ConflictException);
      await expect(promesa).rejects.toThrow('Ya existe un rol con el nombre OPERADOR');
    });

    it('R03: propaga un error inesperado de la base de datos', async () => {
      // ARRANGE
      const falloConexion = new Error('conexión perdida');
      repo.create.mockReturnValue(rol);
      repo.save.mockRejectedValue(falloConexion);

      // ACT
      const promesa = service.create(dto);

      // ASSERT
      await expect(promesa).rejects.toBe(falloConexion);
    });
  });

  describe('findAll', () => {
    it('R04: lista los roles ordenados por nombre', async () => {
      // ARRANGE
      const lista = [{ ...rol, id_rol: 'otro-id', nombre: 'CLIENTE' }, rol];
      repo.find.mockResolvedValue(lista);

      // ACT
      const resultado = await service.findAll();

      // ASSERT
      expect(repo.find).toHaveBeenCalledWith({ order: { nombre: 'ASC' } });
      expect(resultado).toEqual(lista);
    });
  });

  describe('findOne', () => {
    it('R05: devuelve el rol cuando el ID existe', async () => {
      // ARRANGE
      repo.findOneBy.mockResolvedValue(rol);

      // ACT
      const resultado = await service.findOne(id);

      // ASSERT
      expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: id });
      expect(resultado).toEqual(rol);
    });

    it('R06: rechaza un ID que no existe', async () => {
      // ARRANGE
      repo.findOneBy.mockResolvedValue(null);

      // ACT
      const promesa = service.findOne(id);

      // ASSERT
      await expect(promesa).rejects.toThrow(NotFoundException);
      await expect(promesa).rejects.toThrow(`Rol con id ${id} no encontrado`);
    });
  });

  describe('update', () => {
    it('R07: actualiza la descripción de un rol existente', async () => {
      // ARRANGE
      const cambios: UpdateRolDto = { descripcion: 'Gestiona el catálogo' };
      repo.findOneBy.mockResolvedValue({ ...rol });
      repo.save.mockImplementation(async (entidad) => entidad);

      // ACT
      const resultado = await service.update(id, cambios);

      // ASSERT
      expect(repo.merge).toHaveBeenCalledWith(expect.objectContaining({ id_rol: id }), cambios);
      expect(repo.save).toHaveBeenCalledTimes(1);
      expect(resultado).toEqual({ ...rol, descripcion: 'Gestiona el catálogo' });
    });

    it('R08: rechaza cambiar el nombre a uno que ya existe', async () => {
      // ARRANGE
      repo.findOneBy.mockResolvedValue({ ...rol });
      repo.save.mockRejectedValue(errorPostgres('23505'));

      // ACT
      const promesa = service.update(id, { nombre: 'CLIENTE' });

      // ASSERT
      await expect(promesa).rejects.toThrow(ConflictException);
      await expect(promesa).rejects.toThrow('Ya existe un rol con el nombre CLIENTE');
    });

    it('R09: no actualiza si el rol no existe', async () => {
      // ARRANGE
      repo.findOneBy.mockResolvedValue(null);

      // ACT
      const promesa = service.update(id, { descripcion: 'x' });

      // ASSERT
      await expect(promesa).rejects.toThrow(NotFoundException);
      expect(repo.merge).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('R10: elimina un rol existente', async () => {
      // ARRANGE
      repo.findOneBy.mockResolvedValue(rol);
      repo.delete.mockResolvedValue({ affected: 1, raw: [] });

      // ACT
      const resultado = await service.remove(id);

      // ASSERT
      expect(repo.delete).toHaveBeenCalledWith({ id_rol: id });
      expect(resultado).toEqual({ mensaje: 'Rol eliminado', id_rol: id });
    });

    it('R11: no elimina un rol asignado a usuarios (FK)', async () => {
      // ARRANGE
      repo.findOneBy.mockResolvedValue(rol);
      repo.delete.mockRejectedValue(errorPostgres('23503'));

      // ACT
      const promesa = service.remove(id);

      // ASSERT
      await expect(promesa).rejects.toThrow(ConflictException);
      await expect(promesa).rejects.toThrow('No se puede eliminar: el rol está asignado a usuarios');
    });
  });
});
