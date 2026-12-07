import { MigrationInterface, QueryRunner } from "typeorm";

export class Caja1796681492467 implements MigrationInterface {
    name = 'Caja1796681492467'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`cajas\` (\`id\` int NOT NULL AUTO_INCREMENT, \`usuario_id\` int NOT NULL, \`apertura\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`cierre\` datetime NULL, \`estado\` enum ('abierta', 'cerrada') NOT NULL DEFAULT 'abierta', \`abierta_por\` int NULL, \`fondo_inicial\` decimal(12,2) NOT NULL, \`ventas_efectivo\` decimal(12,2) NULL, \`ventas_transferencia\` decimal(12,2) NULL, \`abonos_efectivo\` decimal(12,2) NULL, \`abonos_transferencia\` decimal(12,2) NULL, \`efectivo_esperado\` decimal(12,2) NULL, \`efectivo_contado\` decimal(12,2) NULL, \`diferencia\` decimal(12,2) NULL, \`observaciones\` varchar(255) NULL, UNIQUE INDEX \`IDX_c3e2f868584e423f3b11a55c07\` (\`abierta_por\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`ventas\` ADD \`caja_id\` int NULL`);
        await queryRunner.query(`ALTER TABLE \`ventas\` ADD \`metodo_pago\` enum ('efectivo', 'transferencia') NULL`);
        await queryRunner.query(`ALTER TABLE \`ventas\` ADD \`referencia_pago\` varchar(60) NULL`);
        await queryRunner.query(`ALTER TABLE \`abonos\` ADD \`caja_id\` int NULL`);
        // Las ventas de contado anteriores se cobraron en efectivo.
        await queryRunner.query(`UPDATE \`ventas\` SET \`metodo_pago\` = 'efectivo' WHERE \`tipo_pago\` = 'contado'`);
        await queryRunner.query(`ALTER TABLE \`cajas\` ADD CONSTRAINT \`FK_6f28154a3dda0d70c72867f7c97\` FOREIGN KEY (\`usuario_id\`) REFERENCES \`usuarios\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`cajas\` DROP FOREIGN KEY \`FK_6f28154a3dda0d70c72867f7c97\``);
        await queryRunner.query(`ALTER TABLE \`abonos\` DROP COLUMN \`caja_id\``);
        await queryRunner.query(`ALTER TABLE \`ventas\` DROP COLUMN \`referencia_pago\``);
        await queryRunner.query(`ALTER TABLE \`ventas\` DROP COLUMN \`metodo_pago\``);
        await queryRunner.query(`ALTER TABLE \`ventas\` DROP COLUMN \`caja_id\``);
        await queryRunner.query(`DROP INDEX \`IDX_c3e2f868584e423f3b11a55c07\` ON \`cajas\``);
        await queryRunner.query(`DROP TABLE \`cajas\``);
    }

}
