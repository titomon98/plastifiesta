import { MigrationInterface, QueryRunner } from "typeorm";

export class Devoluciones1796681681202 implements MigrationInterface {
    name = 'Devoluciones1796681681202'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`devoluciones\` (\`id\` int NOT NULL AUTO_INCREMENT, \`fecha\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`venta_id\` int NOT NULL, \`usuario_id\` int NOT NULL, \`caja_id\` int NULL, \`total\` decimal(12,2) NOT NULL, \`a_saldo\` decimal(12,2) NOT NULL DEFAULT '0.00', \`reembolso\` decimal(12,2) NOT NULL DEFAULT '0.00', \`metodo_reembolso\` enum ('efectivo', 'transferencia') NULL, \`observaciones\` varchar(255) NULL, \`clave\` varchar(36) NULL, UNIQUE INDEX \`IDX_569d6bd38ecba174583f5e709a\` (\`clave\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`detalle_devoluciones\` (\`id\` int NOT NULL AUTO_INCREMENT, \`devolucion_id\` int NOT NULL, \`detalle_venta_id\` int NOT NULL, \`producto_id\` int NOT NULL, \`presentacion_id\` int NOT NULL, \`cantidad\` int NOT NULL, \`unidades\` int NOT NULL, \`buen_estado\` tinyint NOT NULL, \`precio_unitario\` decimal(12,2) NOT NULL, \`subtotal\` decimal(12,2) NOT NULL, \`costo_unitario\` decimal(16,6) NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`cajas\` ADD \`devoluciones_efectivo\` decimal(12,2) NULL`);
        await queryRunner.query(`ALTER TABLE \`cajas\` ADD \`devoluciones_transferencia\` decimal(12,2) NULL`);
        await queryRunner.query(`ALTER TABLE \`bajas\` ADD \`proveedor_id\` int NULL`);
        await queryRunner.query(`ALTER TABLE \`movimientos\` CHANGE \`tipo\` \`tipo\` enum ('compra', 'anulacion_compra', 'venta', 'anulacion_venta', 'traslado_salida', 'traslado_entrada', 'ajuste', 'asignacion_lote', 'baja', 'devolucion_cliente', 'devolucion_proveedor') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`bajas\` CHANGE \`motivo\` \`motivo\` enum ('vencido', 'danado', 'proveedor') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`devoluciones\` ADD CONSTRAINT \`FK_d51cc3aa053995cda9816ba1c39\` FOREIGN KEY (\`venta_id\`) REFERENCES \`ventas\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`devoluciones\` ADD CONSTRAINT \`FK_baccf9eefac37fd24b921b35d72\` FOREIGN KEY (\`usuario_id\`) REFERENCES \`usuarios\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_devoluciones\` ADD CONSTRAINT \`FK_aff5379d73ed11ca31e0800c9f3\` FOREIGN KEY (\`devolucion_id\`) REFERENCES \`devoluciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_devoluciones\` ADD CONSTRAINT \`FK_283a59e5306a36708f7e422bbea\` FOREIGN KEY (\`detalle_venta_id\`) REFERENCES \`detalle_ventas\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_devoluciones\` ADD CONSTRAINT \`FK_e6cc98c7051e3a6872cfbe5d85e\` FOREIGN KEY (\`producto_id\`) REFERENCES \`productos\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_devoluciones\` ADD CONSTRAINT \`FK_91b994c167e47ac14328f63d221\` FOREIGN KEY (\`presentacion_id\`) REFERENCES \`presentaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`bajas\` ADD CONSTRAINT \`FK_23bed0440d95664fc3e9bbdb4f6\` FOREIGN KEY (\`proveedor_id\`) REFERENCES \`proveedores\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`bajas\` DROP FOREIGN KEY \`FK_23bed0440d95664fc3e9bbdb4f6\``);
        await queryRunner.query(`ALTER TABLE \`detalle_devoluciones\` DROP FOREIGN KEY \`FK_91b994c167e47ac14328f63d221\``);
        await queryRunner.query(`ALTER TABLE \`detalle_devoluciones\` DROP FOREIGN KEY \`FK_e6cc98c7051e3a6872cfbe5d85e\``);
        await queryRunner.query(`ALTER TABLE \`detalle_devoluciones\` DROP FOREIGN KEY \`FK_283a59e5306a36708f7e422bbea\``);
        await queryRunner.query(`ALTER TABLE \`detalle_devoluciones\` DROP FOREIGN KEY \`FK_aff5379d73ed11ca31e0800c9f3\``);
        await queryRunner.query(`ALTER TABLE \`devoluciones\` DROP FOREIGN KEY \`FK_baccf9eefac37fd24b921b35d72\``);
        await queryRunner.query(`ALTER TABLE \`devoluciones\` DROP FOREIGN KEY \`FK_d51cc3aa053995cda9816ba1c39\``);
        await queryRunner.query(`ALTER TABLE \`bajas\` CHANGE \`motivo\` \`motivo\` enum ('vencido', 'danado') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`movimientos\` CHANGE \`tipo\` \`tipo\` enum ('compra', 'anulacion_compra', 'venta', 'anulacion_venta', 'traslado_salida', 'traslado_entrada', 'ajuste', 'asignacion_lote', 'baja') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`bajas\` DROP COLUMN \`proveedor_id\``);
        await queryRunner.query(`ALTER TABLE \`cajas\` DROP COLUMN \`devoluciones_transferencia\``);
        await queryRunner.query(`ALTER TABLE \`cajas\` DROP COLUMN \`devoluciones_efectivo\``);
        await queryRunner.query(`DROP TABLE \`detalle_devoluciones\``);
        await queryRunner.query(`DROP INDEX \`IDX_569d6bd38ecba174583f5e709a\` ON \`devoluciones\``);
        await queryRunner.query(`DROP TABLE \`devoluciones\``);
    }

}
