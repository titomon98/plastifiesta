import { MigrationInterface, QueryRunner } from "typeorm";

export class PrecioLista1796506220575 implements MigrationInterface {
    name = 'PrecioLista1796506220575'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`detalle_ventas\` ADD \`precio_lista\` decimal(12,2) NOT NULL`);
        // Ventas anteriores: no había ajuste, el precio de lista es el que se cobró.
        await queryRunner.query(`UPDATE \`detalle_ventas\` SET \`precio_lista\` = \`precio_unitario\``);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`detalle_ventas\` DROP COLUMN \`precio_lista\``);
    }

}
