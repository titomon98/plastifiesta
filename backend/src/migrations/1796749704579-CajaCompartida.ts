import { MigrationInterface, QueryRunner } from "typeorm";

export class CajaCompartida1796749704579 implements MigrationInterface {
    name = 'CajaCompartida1796749704579'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`cajas\` ADD \`cerrada_por_id\` int NULL`);
        await queryRunner.query(`ALTER TABLE \`cajas\` ADD \`abierta\` tinyint NULL`);
        // Antes había una caja abierta por usuario; ahora una sola gaveta. Si hay varias abiertas, se unen en la más reciente:
        // sus ventas, abonos, devoluciones y fondo pasan a ella, y las demás quedan cerradas con una nota.
        const abiertas: { id: number }[] = await queryRunner.query(`SELECT id FROM cajas WHERE estado = 'abierta' ORDER BY id DESC`);
        if (abiertas.length) {
            const [queda, ...otras] = abiertas.map((c) => c.id);
            for (const id of otras) {
                for (const t of ['ventas', 'abonos', 'devoluciones']) await queryRunner.query(`UPDATE ${t} SET caja_id = ? WHERE caja_id = ?`, [queda, id]);
                await queryRunner.query(`UPDATE cajas SET fondo_inicial = fondo_inicial + (SELECT f FROM (SELECT fondo_inicial AS f FROM cajas WHERE id = ?) x) WHERE id = ?`, [id, queda]);
                await queryRunner.query(`UPDATE cajas SET estado = 'cerrada', cierre = UTC_TIMESTAMP(), observaciones = ? WHERE id = ?`, [`Unida a la caja #${queda} (caja compartida)`, id]);
            }
            await queryRunner.query(`UPDATE cajas SET abierta = 1 WHERE id = ?`, [queda]);
        }
        await queryRunner.query(`DROP INDEX \`IDX_c3e2f868584e423f3b11a55c07\` ON \`cajas\``);
        await queryRunner.query(`ALTER TABLE \`cajas\` DROP COLUMN \`abierta_por\``);
        await queryRunner.query(`ALTER TABLE \`cajas\` ADD UNIQUE INDEX \`IDX_73e197f7332c9ff7eae4786381\` (\`abierta\`)`);
        await queryRunner.query(`ALTER TABLE \`cajas\` ADD CONSTRAINT \`FK_b16580b41d57e6d2ccaf57fea6f\` FOREIGN KEY (\`cerrada_por_id\`) REFERENCES \`usuarios\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`cajas\` DROP FOREIGN KEY \`FK_b16580b41d57e6d2ccaf57fea6f\``);
        await queryRunner.query(`ALTER TABLE \`cajas\` DROP INDEX \`IDX_73e197f7332c9ff7eae4786381\``);
        await queryRunner.query(`ALTER TABLE \`cajas\` DROP COLUMN \`abierta\``);
        await queryRunner.query(`ALTER TABLE \`cajas\` DROP COLUMN \`cerrada_por_id\``);
        await queryRunner.query(`ALTER TABLE \`cajas\` ADD \`abierta_por\` int NULL`);
        await queryRunner.query(`CREATE UNIQUE INDEX \`IDX_c3e2f868584e423f3b11a55c07\` ON \`cajas\` (\`abierta_por\`)`);
    }

}
