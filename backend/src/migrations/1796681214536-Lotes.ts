import { MigrationInterface, QueryRunner } from "typeorm";

export class Lotes1796681214536 implements MigrationInterface {
    name = 'Lotes1796681214536'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`lotes\` (\`id\` int NOT NULL AUTO_INCREMENT, \`producto_id\` int NOT NULL, \`ubicacion_id\` int NOT NULL, \`vencimiento\` date NOT NULL, \`codigo\` varchar(40) NOT NULL DEFAULT '', \`cantidad\` int NOT NULL DEFAULT '0', UNIQUE INDEX \`IDX_512558d94679fe92e7dfd682e6\` (\`producto_id\`, \`ubicacion_id\`, \`vencimiento\`, \`codigo\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`bajas\` (\`id\` int NOT NULL AUTO_INCREMENT, \`fecha\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`usuario_id\` int NOT NULL, \`producto_id\` int NOT NULL, \`presentacion_id\` int NOT NULL, \`ubicacion_id\` int NOT NULL, \`lote_id\` int NULL, \`cantidad\` int NOT NULL, \`unidades\` int NOT NULL, \`motivo\` enum ('vencido', 'danado') NOT NULL, \`observaciones\` varchar(255) NULL, \`perdida\` decimal(12,2) NOT NULL, \`clave\` varchar(36) NULL, UNIQUE INDEX \`IDX_57fb01322ba7ac6007a5be9e39\` (\`clave\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`configuracion\` (\`clave\` varchar(60) NOT NULL, \`valor\` varchar(255) NOT NULL, PRIMARY KEY (\`clave\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`detalle_compras\` ADD \`vencimiento\` date NULL`);
        await queryRunner.query(`ALTER TABLE \`detalle_compras\` ADD \`lote\` varchar(40) NULL`);
        await queryRunner.query(`ALTER TABLE \`movimientos\` ADD \`lote_id\` int NULL`);
        await queryRunner.query(`ALTER TABLE \`movimientos\` CHANGE \`tipo\` \`tipo\` enum ('compra', 'anulacion_compra', 'venta', 'anulacion_venta', 'traslado_salida', 'traslado_entrada', 'ajuste', 'asignacion_lote', 'baja') NOT NULL`);
        await queryRunner.query(`CREATE INDEX \`IDX_7da4457c215e6d2e8c65a37fe2\` ON \`movimientos\` (\`referencia\`)`);
        await queryRunner.query(`ALTER TABLE \`movimientos\` ADD CONSTRAINT \`FK_025cbd551833af24c0b1457e1c6\` FOREIGN KEY (\`lote_id\`) REFERENCES \`lotes\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`lotes\` ADD CONSTRAINT \`FK_947bc42513ff248a61bd30d8900\` FOREIGN KEY (\`producto_id\`) REFERENCES \`productos\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`lotes\` ADD CONSTRAINT \`FK_1f4fb91ec87cb43a41e700cdb52\` FOREIGN KEY (\`ubicacion_id\`) REFERENCES \`ubicaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`bajas\` ADD CONSTRAINT \`FK_6413e2670525a02a5779f421240\` FOREIGN KEY (\`usuario_id\`) REFERENCES \`usuarios\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`bajas\` ADD CONSTRAINT \`FK_7e5279390a6db9c52ea9d0e828e\` FOREIGN KEY (\`producto_id\`) REFERENCES \`productos\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`bajas\` ADD CONSTRAINT \`FK_e9d30838c20c0593b44b3cd7daf\` FOREIGN KEY (\`presentacion_id\`) REFERENCES \`presentaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`bajas\` ADD CONSTRAINT \`FK_2cea4c027b75b67eb7d97509d16\` FOREIGN KEY (\`ubicacion_id\`) REFERENCES \`ubicaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`bajas\` ADD CONSTRAINT \`FK_3363a17655d28b41bdfe306c565\` FOREIGN KEY (\`lote_id\`) REFERENCES \`lotes\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`bajas\` DROP FOREIGN KEY \`FK_3363a17655d28b41bdfe306c565\``);
        await queryRunner.query(`ALTER TABLE \`bajas\` DROP FOREIGN KEY \`FK_2cea4c027b75b67eb7d97509d16\``);
        await queryRunner.query(`ALTER TABLE \`bajas\` DROP FOREIGN KEY \`FK_e9d30838c20c0593b44b3cd7daf\``);
        await queryRunner.query(`ALTER TABLE \`bajas\` DROP FOREIGN KEY \`FK_7e5279390a6db9c52ea9d0e828e\``);
        await queryRunner.query(`ALTER TABLE \`bajas\` DROP FOREIGN KEY \`FK_6413e2670525a02a5779f421240\``);
        await queryRunner.query(`ALTER TABLE \`lotes\` DROP FOREIGN KEY \`FK_1f4fb91ec87cb43a41e700cdb52\``);
        await queryRunner.query(`ALTER TABLE \`lotes\` DROP FOREIGN KEY \`FK_947bc42513ff248a61bd30d8900\``);
        await queryRunner.query(`ALTER TABLE \`movimientos\` DROP FOREIGN KEY \`FK_025cbd551833af24c0b1457e1c6\``);
        await queryRunner.query(`DROP INDEX \`IDX_7da4457c215e6d2e8c65a37fe2\` ON \`movimientos\``);
        await queryRunner.query(`ALTER TABLE \`movimientos\` CHANGE \`tipo\` \`tipo\` enum ('compra', 'anulacion_compra', 'venta', 'anulacion_venta', 'traslado_salida', 'traslado_entrada', 'ajuste') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`movimientos\` DROP COLUMN \`lote_id\``);
        await queryRunner.query(`ALTER TABLE \`detalle_compras\` DROP COLUMN \`lote\``);
        await queryRunner.query(`ALTER TABLE \`detalle_compras\` DROP COLUMN \`vencimiento\``);
        await queryRunner.query(`DROP TABLE \`configuracion\``);
        await queryRunner.query(`DROP INDEX \`IDX_57fb01322ba7ac6007a5be9e39\` ON \`bajas\``);
        await queryRunner.query(`DROP TABLE \`bajas\``);
        await queryRunner.query(`DROP INDEX \`IDX_512558d94679fe92e7dfd682e6\` ON \`lotes\``);
        await queryRunner.query(`DROP TABLE \`lotes\``);
    }

}
