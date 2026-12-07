import { MigrationInterface, QueryRunner } from "typeorm";

export class CotizacionesYEncargado1796666971967 implements MigrationInterface {
    name = 'CotizacionesYEncargado1796666971967'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`cotizaciones\` (\`id\` int NOT NULL AUTO_INCREMENT, \`fecha\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`usuario_id\` int NOT NULL, \`cliente_id\` int NULL, \`nombre_cliente\` varchar(120) NULL, \`telefono\` varchar(20) NULL, \`valida_hasta\` date NOT NULL, \`observaciones\` varchar(255) NULL, \`total\` decimal(12,2) NOT NULL, \`estado\` enum ('pendiente', 'convertida', 'anulada') NOT NULL DEFAULT 'pendiente', \`venta_id\` int NULL, \`clave\` varchar(36) NULL, UNIQUE INDEX \`IDX_997ee68e72ec6c47c290fe0438\` (\`venta_id\`), UNIQUE INDEX \`IDX_5967b1a211f1e7c09271986b0d\` (\`clave\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`detalle_cotizaciones\` (\`id\` int NOT NULL AUTO_INCREMENT, \`cotizacion_id\` int NOT NULL, \`producto_id\` int NOT NULL, \`presentacion_id\` int NOT NULL, \`cantidad\` int NOT NULL, \`tipo_precio\` enum ('unidad', 'menudeo', 'mayoreo') NOT NULL, \`precio_lista\` decimal(12,2) NOT NULL, \`precio_unitario\` decimal(12,2) NOT NULL, \`subtotal\` decimal(12,2) NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`ventas\` ADD \`cotizacion_id\` int NULL`);
        await queryRunner.query(`ALTER TABLE \`usuarios\` CHANGE \`rol\` \`rol\` enum ('admin', 'encargado', 'vendedor') NOT NULL DEFAULT 'vendedor'`);
        await queryRunner.query(`ALTER TABLE \`cotizaciones\` ADD CONSTRAINT \`FK_de57c2896aac257e6a756b71e25\` FOREIGN KEY (\`usuario_id\`) REFERENCES \`usuarios\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`cotizaciones\` ADD CONSTRAINT \`FK_2cf99c6ac76073a218b239dddac\` FOREIGN KEY (\`cliente_id\`) REFERENCES \`clientes\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_cotizaciones\` ADD CONSTRAINT \`FK_5eccfb7124d67c2922ec589d1d5\` FOREIGN KEY (\`cotizacion_id\`) REFERENCES \`cotizaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_cotizaciones\` ADD CONSTRAINT \`FK_11c7233ae936f7c9259dc74efc0\` FOREIGN KEY (\`producto_id\`) REFERENCES \`productos\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`detalle_cotizaciones\` ADD CONSTRAINT \`FK_6c8f12af52a111ef9fb729f90d8\` FOREIGN KEY (\`presentacion_id\`) REFERENCES \`presentaciones\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`detalle_cotizaciones\` DROP FOREIGN KEY \`FK_6c8f12af52a111ef9fb729f90d8\``);
        await queryRunner.query(`ALTER TABLE \`detalle_cotizaciones\` DROP FOREIGN KEY \`FK_11c7233ae936f7c9259dc74efc0\``);
        await queryRunner.query(`ALTER TABLE \`detalle_cotizaciones\` DROP FOREIGN KEY \`FK_5eccfb7124d67c2922ec589d1d5\``);
        await queryRunner.query(`ALTER TABLE \`cotizaciones\` DROP FOREIGN KEY \`FK_2cf99c6ac76073a218b239dddac\``);
        await queryRunner.query(`ALTER TABLE \`cotizaciones\` DROP FOREIGN KEY \`FK_de57c2896aac257e6a756b71e25\``);
        await queryRunner.query(`ALTER TABLE \`usuarios\` CHANGE \`rol\` \`rol\` enum ('admin', 'vendedor') NOT NULL DEFAULT 'vendedor'`);
        await queryRunner.query(`ALTER TABLE \`ventas\` DROP COLUMN \`cotizacion_id\``);
        await queryRunner.query(`DROP TABLE \`detalle_cotizaciones\``);
        await queryRunner.query(`DROP INDEX \`IDX_5967b1a211f1e7c09271986b0d\` ON \`cotizaciones\``);
        await queryRunner.query(`DROP INDEX \`IDX_997ee68e72ec6c47c290fe0438\` ON \`cotizaciones\``);
        await queryRunner.query(`DROP TABLE \`cotizaciones\``);
    }

}
