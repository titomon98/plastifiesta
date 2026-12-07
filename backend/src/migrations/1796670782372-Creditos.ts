import { MigrationInterface, QueryRunner } from "typeorm";

export class Creditos1796670782372 implements MigrationInterface {
    name = 'Creditos1796670782372'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`abonos\` (\`id\` int NOT NULL AUTO_INCREMENT, \`fecha\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`venta_id\` int NOT NULL, \`cliente_id\` int NOT NULL, \`usuario_id\` int NOT NULL, \`monto\` decimal(12,2) NOT NULL, \`metodo\` enum ('efectivo', 'transferencia') NOT NULL, \`referencia\` varchar(60) NULL, \`saldo_anterior\` decimal(12,2) NOT NULL, \`saldo_nuevo\` decimal(12,2) NOT NULL, \`estado\` enum ('activo', 'anulado') NOT NULL DEFAULT 'activo', \`clave\` varchar(36) NULL, UNIQUE INDEX \`IDX_938075b45ef198199435949f44\` (\`clave\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`clientes\` ADD \`limite_credito\` decimal(12,2) NULL`);
        await queryRunner.query(`ALTER TABLE \`clientes\` ADD \`fiador_nombre\` varchar(120) NULL`);
        await queryRunner.query(`ALTER TABLE \`clientes\` ADD \`fiador_telefono\` varchar(30) NULL`);
        await queryRunner.query(`ALTER TABLE \`clientes\` ADD \`fiador_dpi\` varchar(20) NULL`);
        await queryRunner.query(`ALTER TABLE \`ventas\` ADD \`tipo_pago\` enum ('contado', 'credito') NOT NULL DEFAULT 'contado'`);
        await queryRunner.query(`ALTER TABLE \`ventas\` ADD \`fecha_pago\` date NULL`);
        await queryRunner.query(`ALTER TABLE \`ventas\` ADD \`saldo\` decimal(12,2) NOT NULL DEFAULT '0.00'`);
        await queryRunner.query(`ALTER TABLE \`abonos\` ADD CONSTRAINT \`FK_5679e148ead3e688a283d30e04c\` FOREIGN KEY (\`venta_id\`) REFERENCES \`ventas\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`abonos\` ADD CONSTRAINT \`FK_efacb5b525865a2f7b88d2a44fd\` FOREIGN KEY (\`cliente_id\`) REFERENCES \`clientes\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`abonos\` ADD CONSTRAINT \`FK_021aee1f2db37f8a6d7dd460534\` FOREIGN KEY (\`usuario_id\`) REFERENCES \`usuarios\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`abonos\` DROP FOREIGN KEY \`FK_021aee1f2db37f8a6d7dd460534\``);
        await queryRunner.query(`ALTER TABLE \`abonos\` DROP FOREIGN KEY \`FK_efacb5b525865a2f7b88d2a44fd\``);
        await queryRunner.query(`ALTER TABLE \`abonos\` DROP FOREIGN KEY \`FK_5679e148ead3e688a283d30e04c\``);
        await queryRunner.query(`ALTER TABLE \`ventas\` DROP COLUMN \`saldo\``);
        await queryRunner.query(`ALTER TABLE \`ventas\` DROP COLUMN \`fecha_pago\``);
        await queryRunner.query(`ALTER TABLE \`ventas\` DROP COLUMN \`tipo_pago\``);
        await queryRunner.query(`ALTER TABLE \`clientes\` DROP COLUMN \`fiador_dpi\``);
        await queryRunner.query(`ALTER TABLE \`clientes\` DROP COLUMN \`fiador_telefono\``);
        await queryRunner.query(`ALTER TABLE \`clientes\` DROP COLUMN \`fiador_nombre\``);
        await queryRunner.query(`ALTER TABLE \`clientes\` DROP COLUMN \`limite_credito\``);
        await queryRunner.query(`DROP INDEX \`IDX_938075b45ef198199435949f44\` ON \`abonos\``);
        await queryRunner.query(`DROP TABLE \`abonos\``);
    }

}
