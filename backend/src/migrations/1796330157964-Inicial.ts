import { MigrationInterface, QueryRunner } from "typeorm";

export class Inicial1796330157964 implements MigrationInterface {
    name = 'Inicial1796330157964'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`categorias\` (\`id\` int NOT NULL AUTO_INCREMENT, \`nombre\` varchar(80) NOT NULL, \`activo\` tinyint NOT NULL DEFAULT 1, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`marcas\` (\`id\` int NOT NULL AUTO_INCREMENT, \`nombre\` varchar(80) NOT NULL, \`activo\` tinyint NOT NULL DEFAULT 1, UNIQUE INDEX \`IDX_29f5713899c32a96a8900143c6\` (\`nombre\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`tamanos\` (\`id\` int NOT NULL AUTO_INCREMENT, \`nombre\` varchar(80) NOT NULL, \`activo\` tinyint NOT NULL DEFAULT 1, UNIQUE INDEX \`IDX_56e8fa0bde185a51c48a0d5447\` (\`nombre\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`ubicaciones\` (\`id\` int NOT NULL AUTO_INCREMENT, \`nombre\` varchar(80) NOT NULL, \`activo\` tinyint NOT NULL DEFAULT 1, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`clientes\` (\`id\` int NOT NULL AUTO_INCREMENT, \`nombre\` varchar(120) NOT NULL, \`nit\` varchar(20) NOT NULL DEFAULT 'CF', \`telefono\` varchar(30) NULL, \`direccion\` varchar(200) NULL, \`activo\` tinyint NOT NULL DEFAULT 1, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`proveedores\` (\`id\` int NOT NULL AUTO_INCREMENT, \`empresa\` varchar(150) NOT NULL, \`contacto\` varchar(120) NULL, \`telefono\` varchar(30) NULL, \`direccion\` varchar(200) NULL, \`descripcion\` varchar(255) NULL, \`activo\` tinyint NOT NULL DEFAULT 1, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`productos\` (\`id\` int NOT NULL AUTO_INCREMENT, \`nombre\` varchar(120) NOT NULL, \`marca_id\` int NULL, \`tamano_id\` int NULL, \`unidad_base\` varchar(30) NOT NULL DEFAULT 'unidad', \`descripcion\` varchar(255) NULL, \`categoria_id\` int NULL, \`costo\` decimal(16,6) NOT NULL DEFAULT '0.000000', \`existencia_minima\` int NOT NULL DEFAULT '0', \`tiene_vencimiento\` tinyint NOT NULL DEFAULT 0, \`activo\` tinyint NOT NULL DEFAULT 1, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`presentaciones\` (\`id\` int NOT NULL AUTO_INCREMENT, \`producto_id\` int NOT NULL, \`nombre\` varchar(40) NOT NULL, \`unidades\` int NOT NULL, \`codigo\` varchar(60) NULL, \`precio_unidad\` decimal(12,2) NOT NULL DEFAULT '0.00', \`precio_menudeo\` decimal(12,2) NOT NULL DEFAULT '0.00', \`precio_mayoreo\` decimal(12,2) NOT NULL DEFAULT '0.00', \`activo\` tinyint NOT NULL DEFAULT 1, UNIQUE INDEX \`IDX_eb749c7fc29997dcfa92087e7b\` (\`codigo\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`usuarios\` (\`id\` int NOT NULL AUTO_INCREMENT, \`nombre\` varchar(80) NOT NULL, \`apellido\` varchar(80) NOT NULL DEFAULT '', \`usuario\` varchar(45) NOT NULL, \`password\` varchar(255) NOT NULL, \`rol\` enum ('admin', 'vendedor') NOT NULL DEFAULT 'vendedor', \`activo\` tinyint NOT NULL DEFAULT 1, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_0790a401b9d234fa921e9aa177\` (\`usuario\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`compras\` (\`id\` int NOT NULL AUTO_INCREMENT, \`fecha\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`proveedor_id\` int NOT NULL, \`usuario_id\` int NOT NULL, \`ubicacion_id\` int NOT NULL, \`numero_documento\` varchar(50) NULL, \`descripcion\` varchar(255) NULL, \`total\` decimal(12,2) NOT NULL, \`estado\` enum ('activa', 'anulada') NOT NULL DEFAULT 'activa', \`clave\` varchar(36) NULL, UNIQUE INDEX \`IDX_9131bbe0ab03e7f6631584fe1d\` (\`clave\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`detalle_compras\` (\`id\` int NOT NULL AUTO_INCREMENT, \`compra_id\` int NOT NULL, \`producto_id\` int NOT NULL, \`presentacion_id\` int NOT NULL, \`cantidad\` int NOT NULL, \`unidades\` int NOT NULL, \`costo_unitario\` decimal(12,2) NOT NULL, \`subtotal\` decimal(12,2) NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`existencias\` (\`id\` int NOT NULL AUTO_INCREMENT, \`producto_id\` int NOT NULL, \`ubicacion_id\` int NOT NULL, \`cantidad\` int NOT NULL DEFAULT '0', UNIQUE INDEX \`IDX_ec4ca920e9fedb3faa0076ce66\` (\`producto_id\`, \`ubicacion_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`movimientos\` (\`id\` int NOT NULL AUTO_INCREMENT, \`fecha\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`tipo\` enum ('compra', 'anulacion_compra', 'venta', 'anulacion_venta', 'traslado_salida', 'traslado_entrada', 'ajuste') NOT NULL, \`producto_id\` int NOT NULL, \`ubicacion_id\` int NOT NULL, \`cantidad\` int NOT NULL, \`usuario_id\` int NOT NULL, \`referencia\` varchar(120) NULL, INDEX \`IDX_bbb287b8ea131edf587710a7ad\` (\`producto_id\`, \`fecha\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`traslados\` (\`id\` int NOT NULL AUTO_INCREMENT, \`fecha\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`origen_id\` int NOT NULL, \`destino_id\` int NOT NULL, \`usuario_id\` int NOT NULL, \`descripcion\` varchar(255) NULL, \`estado\` enum ('pendiente', 'recibido', 'anulado') NOT NULL DEFAULT 'pendiente', \`recibido_por_id\` int NULL, \`fecha_recibido\` datetime NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`detalle_traslados\` (\`id\` int NOT NULL AUTO_INCREMENT, \`traslado_id\` int NOT NULL, \`producto_id\` int NOT NULL, \`presentacion_id\` int NOT NULL, \`cantidad\` int NOT NULL, \`unidades_por_presentacion\` int NOT NULL, \`cantidad_recibida\` int NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`ventas\` (\`id\` int NOT NULL AUTO_INCREMENT, \`fecha\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`cliente_id\` int NULL, \`nit\` varchar(20) NOT NULL DEFAULT 'CF', \`usuario_id\` int NOT NULL, \`ubicacion_id\` int NOT NULL, \`total\` decimal(12,2) NOT NULL, \`estado\` enum ('activa', 'anulada') NOT NULL DEFAULT 'activa', \`observaciones\` varchar(255) NULL, \`clave\` varchar(36) NULL, UNIQUE INDEX \`IDX_9be36a935cf3eb6fc56de3ac99\` (\`clave\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`detalle_ventas\` (\`id\` int NOT NULL AUTO_INCREMENT, \`venta_id\` int NOT NULL, \`producto_id\` int NOT NULL, \`presentacion_id\` int NOT NULL, \`cantidad\` int NOT NULL, \`unidades\` int NOT NULL, \`tipo_precio\` enum ('unidad', 'menudeo', 'mayoreo') NOT NULL, \`precio_unitario\` decimal(12,2) NOT NULL, \`costo_unitario\` decimal(16,6) NOT NULL, \`subtotal\` decimal(12,2) NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`productos\` ADD CONSTRAINT \`FK_db0c18bdd5f379d40ae838e74bd\` FOREIGN KEY (\`marca_id\`) REFERENCES \`marcas\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`productos\` ADD CONSTRAINT \`FK_ce26b6455b81449fb22b032ad66\` FOREIGN KEY (\`tamano_id\`) REFERENCES \`tamanos\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`productos\` ADD CONSTRAINT \`FK_5aaee6054b643e7c778477193a3\` FOREIGN KEY (\`categoria_id\`) REFERENCES \`categorias\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`presentaciones\` ADD CONSTRAINT \`FK_9f4f1800c2128621bf4268b7f85\` FOREIGN KEY (\`producto_id\`) REFERENCES \`productos\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`compras\` ADD CONSTRAINT \`FK_d7b3950fea313d15e46e0c59286\` FOREIGN KEY (\`proveedor_id\`) REFERENCES \`proveedores\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`compras\` ADD CONSTRAINT \`FK_ec0332a11c8fa9c4330aaca0aea\` FOREIGN KEY (\`usuario_id\`) REFERENCES \`usuarios\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`compras\` ADD CONSTRAINT \`FK_c46728729f9a16c51b8f1734ccf\` FOREIGN KEY (\`ubicacion_id\`) REFERENCES \`ubicaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_compras\` ADD CONSTRAINT \`FK_3fc9670dcddd10affeb865a18ed\` FOREIGN KEY (\`compra_id\`) REFERENCES \`compras\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_compras\` ADD CONSTRAINT \`FK_ab97fc85e622965fef77ba3a617\` FOREIGN KEY (\`producto_id\`) REFERENCES \`productos\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_compras\` ADD CONSTRAINT \`FK_bbd85815d109cfb377ea410fee8\` FOREIGN KEY (\`presentacion_id\`) REFERENCES \`presentaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`existencias\` ADD CONSTRAINT \`FK_98bb52545f3949216e8dd873af0\` FOREIGN KEY (\`producto_id\`) REFERENCES \`productos\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`existencias\` ADD CONSTRAINT \`FK_5e90152db806a29f06ea8b03933\` FOREIGN KEY (\`ubicacion_id\`) REFERENCES \`ubicaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`movimientos\` ADD CONSTRAINT \`FK_13d59da1b90d73b146e6f7f770e\` FOREIGN KEY (\`producto_id\`) REFERENCES \`productos\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`movimientos\` ADD CONSTRAINT \`FK_5f4a58a8e9884f5fd8e4dc1278f\` FOREIGN KEY (\`ubicacion_id\`) REFERENCES \`ubicaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`movimientos\` ADD CONSTRAINT \`FK_4c2865c35bf8cd8a08aa438d58e\` FOREIGN KEY (\`usuario_id\`) REFERENCES \`usuarios\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`traslados\` ADD CONSTRAINT \`FK_bd4b43a359ca03fe52678ba8e51\` FOREIGN KEY (\`origen_id\`) REFERENCES \`ubicaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`traslados\` ADD CONSTRAINT \`FK_62c212cfd718c922779c2285c89\` FOREIGN KEY (\`destino_id\`) REFERENCES \`ubicaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`traslados\` ADD CONSTRAINT \`FK_27555cf9f48312bd9bf0208eff0\` FOREIGN KEY (\`usuario_id\`) REFERENCES \`usuarios\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`traslados\` ADD CONSTRAINT \`FK_e85eb55b500e4903c1f906c1cc5\` FOREIGN KEY (\`recibido_por_id\`) REFERENCES \`usuarios\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_traslados\` ADD CONSTRAINT \`FK_f105640c381b1a1fe6aea811c34\` FOREIGN KEY (\`traslado_id\`) REFERENCES \`traslados\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_traslados\` ADD CONSTRAINT \`FK_6e4cab91da7cb5f9e08d3985521\` FOREIGN KEY (\`producto_id\`) REFERENCES \`productos\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_traslados\` ADD CONSTRAINT \`FK_187b9c28c2f8f100ef5abf1e42b\` FOREIGN KEY (\`presentacion_id\`) REFERENCES \`presentaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`ventas\` ADD CONSTRAINT \`FK_6a9b8170c731e6ca2449ea27c52\` FOREIGN KEY (\`cliente_id\`) REFERENCES \`clientes\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`ventas\` ADD CONSTRAINT \`FK_5c564fe8d2b5182a37211405827\` FOREIGN KEY (\`usuario_id\`) REFERENCES \`usuarios\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`ventas\` ADD CONSTRAINT \`FK_f6885841e49fc76192bf34c4aac\` FOREIGN KEY (\`ubicacion_id\`) REFERENCES \`ubicaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_ventas\` ADD CONSTRAINT \`FK_ebfe4ddaa56d1a98410cb4b7f67\` FOREIGN KEY (\`venta_id\`) REFERENCES \`ventas\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_ventas\` ADD CONSTRAINT \`FK_41f061fb15d8454df77e5806478\` FOREIGN KEY (\`producto_id\`) REFERENCES \`productos\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_ventas\` ADD CONSTRAINT \`FK_f8e08224b6505e24d0ab70d3c81\` FOREIGN KEY (\`presentacion_id\`) REFERENCES \`presentaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`detalle_ventas\` DROP FOREIGN KEY \`FK_f8e08224b6505e24d0ab70d3c81\``);
        await queryRunner.query(`ALTER TABLE \`detalle_ventas\` DROP FOREIGN KEY \`FK_41f061fb15d8454df77e5806478\``);
        await queryRunner.query(`ALTER TABLE \`detalle_ventas\` DROP FOREIGN KEY \`FK_ebfe4ddaa56d1a98410cb4b7f67\``);
        await queryRunner.query(`ALTER TABLE \`ventas\` DROP FOREIGN KEY \`FK_f6885841e49fc76192bf34c4aac\``);
        await queryRunner.query(`ALTER TABLE \`ventas\` DROP FOREIGN KEY \`FK_5c564fe8d2b5182a37211405827\``);
        await queryRunner.query(`ALTER TABLE \`ventas\` DROP FOREIGN KEY \`FK_6a9b8170c731e6ca2449ea27c52\``);
        await queryRunner.query(`ALTER TABLE \`detalle_traslados\` DROP FOREIGN KEY \`FK_187b9c28c2f8f100ef5abf1e42b\``);
        await queryRunner.query(`ALTER TABLE \`detalle_traslados\` DROP FOREIGN KEY \`FK_6e4cab91da7cb5f9e08d3985521\``);
        await queryRunner.query(`ALTER TABLE \`detalle_traslados\` DROP FOREIGN KEY \`FK_f105640c381b1a1fe6aea811c34\``);
        await queryRunner.query(`ALTER TABLE \`traslados\` DROP FOREIGN KEY \`FK_e85eb55b500e4903c1f906c1cc5\``);
        await queryRunner.query(`ALTER TABLE \`traslados\` DROP FOREIGN KEY \`FK_27555cf9f48312bd9bf0208eff0\``);
        await queryRunner.query(`ALTER TABLE \`traslados\` DROP FOREIGN KEY \`FK_62c212cfd718c922779c2285c89\``);
        await queryRunner.query(`ALTER TABLE \`traslados\` DROP FOREIGN KEY \`FK_bd4b43a359ca03fe52678ba8e51\``);
        await queryRunner.query(`ALTER TABLE \`movimientos\` DROP FOREIGN KEY \`FK_4c2865c35bf8cd8a08aa438d58e\``);
        await queryRunner.query(`ALTER TABLE \`movimientos\` DROP FOREIGN KEY \`FK_5f4a58a8e9884f5fd8e4dc1278f\``);
        await queryRunner.query(`ALTER TABLE \`movimientos\` DROP FOREIGN KEY \`FK_13d59da1b90d73b146e6f7f770e\``);
        await queryRunner.query(`ALTER TABLE \`existencias\` DROP FOREIGN KEY \`FK_5e90152db806a29f06ea8b03933\``);
        await queryRunner.query(`ALTER TABLE \`existencias\` DROP FOREIGN KEY \`FK_98bb52545f3949216e8dd873af0\``);
        await queryRunner.query(`ALTER TABLE \`detalle_compras\` DROP FOREIGN KEY \`FK_bbd85815d109cfb377ea410fee8\``);
        await queryRunner.query(`ALTER TABLE \`detalle_compras\` DROP FOREIGN KEY \`FK_ab97fc85e622965fef77ba3a617\``);
        await queryRunner.query(`ALTER TABLE \`detalle_compras\` DROP FOREIGN KEY \`FK_3fc9670dcddd10affeb865a18ed\``);
        await queryRunner.query(`ALTER TABLE \`compras\` DROP FOREIGN KEY \`FK_c46728729f9a16c51b8f1734ccf\``);
        await queryRunner.query(`ALTER TABLE \`compras\` DROP FOREIGN KEY \`FK_ec0332a11c8fa9c4330aaca0aea\``);
        await queryRunner.query(`ALTER TABLE \`compras\` DROP FOREIGN KEY \`FK_d7b3950fea313d15e46e0c59286\``);
        await queryRunner.query(`ALTER TABLE \`presentaciones\` DROP FOREIGN KEY \`FK_9f4f1800c2128621bf4268b7f85\``);
        await queryRunner.query(`ALTER TABLE \`productos\` DROP FOREIGN KEY \`FK_5aaee6054b643e7c778477193a3\``);
        await queryRunner.query(`ALTER TABLE \`productos\` DROP FOREIGN KEY \`FK_ce26b6455b81449fb22b032ad66\``);
        await queryRunner.query(`ALTER TABLE \`productos\` DROP FOREIGN KEY \`FK_db0c18bdd5f379d40ae838e74bd\``);
        await queryRunner.query(`DROP TABLE \`detalle_ventas\``);
        await queryRunner.query(`DROP INDEX \`IDX_9be36a935cf3eb6fc56de3ac99\` ON \`ventas\``);
        await queryRunner.query(`DROP TABLE \`ventas\``);
        await queryRunner.query(`DROP TABLE \`detalle_traslados\``);
        await queryRunner.query(`DROP TABLE \`traslados\``);
        await queryRunner.query(`DROP INDEX \`IDX_bbb287b8ea131edf587710a7ad\` ON \`movimientos\``);
        await queryRunner.query(`DROP TABLE \`movimientos\``);
        await queryRunner.query(`DROP INDEX \`IDX_ec4ca920e9fedb3faa0076ce66\` ON \`existencias\``);
        await queryRunner.query(`DROP TABLE \`existencias\``);
        await queryRunner.query(`DROP TABLE \`detalle_compras\``);
        await queryRunner.query(`DROP INDEX \`IDX_9131bbe0ab03e7f6631584fe1d\` ON \`compras\``);
        await queryRunner.query(`DROP TABLE \`compras\``);
        await queryRunner.query(`DROP INDEX \`IDX_0790a401b9d234fa921e9aa177\` ON \`usuarios\``);
        await queryRunner.query(`DROP TABLE \`usuarios\``);
        await queryRunner.query(`DROP INDEX \`IDX_eb749c7fc29997dcfa92087e7b\` ON \`presentaciones\``);
        await queryRunner.query(`DROP TABLE \`presentaciones\``);
        await queryRunner.query(`DROP TABLE \`productos\``);
        await queryRunner.query(`DROP TABLE \`proveedores\``);
        await queryRunner.query(`DROP TABLE \`clientes\``);
        await queryRunner.query(`DROP TABLE \`ubicaciones\``);
        await queryRunner.query(`DROP INDEX \`IDX_56e8fa0bde185a51c48a0d5447\` ON \`tamanos\``);
        await queryRunner.query(`DROP TABLE \`tamanos\``);
        await queryRunner.query(`DROP INDEX \`IDX_29f5713899c32a96a8900143c6\` ON \`marcas\``);
        await queryRunner.query(`DROP TABLE \`marcas\``);
        await queryRunner.query(`DROP TABLE \`categorias\``);
    }

}
