// PDF de la cotización (se genera en el navegador) y mensaje para WhatsApp (enlace wa.me, sin la API de WhatsApp).
import logo from './assets/logo.png'
import { fecha, nombrePresentacion, nombreProducto, q } from './formato.js'

const AZUL = [1, 26, 81]
const AMARILLO = [253, 188, 40]
const OSCURO = [23, 26, 33]

/** 2026-12-22 -> 22/12/2026 */
export const dmy = (iso) => iso.split('-').reverse().join('/')
export const nombreCliente = (c) => c.cliente?.nombre ?? c.nombreCliente ?? 'Consumidor final'
export const nombreArchivo = (c) => `Cotizacion-${c.id}-Plastifiesta.pdf`
const descripcion = (d) => `${nombrePresentacion(d.presentacion)} · ${nombreProducto(d.producto)}`

/** Logo como JPEG sobre blanco: el PNG original haría pesar el PDF ~300 KB; así queda en ~30 KB. */
const logoJpeg = () =>
  new Promise((ok, mal) => {
    const img = new Image()
    img.onload = () => {
      const lienzo = Object.assign(document.createElement('canvas'), { width: 240, height: 240 })
      const ctx = lienzo.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, 240, 240)
      ctx.drawImage(img, 0, 0, 240, 240)
      ok(lienzo.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = mal
    img.src = logo
  })

export async function pdfCotizacion(c) {
  // jsPDF pesa ~400 KB: se carga solo al abrir una cotización.
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'mm', format: 'letter' })
  const ancho = doc.internal.pageSize.getWidth()
  const der = ancho - 15
  try {
    doc.addImage(await logoJpeg(), 'JPEG', 15, 10, 30, 30)
  } catch {
    // sin logo, el resto del PDF sale igual
  }
  doc.setFont('helvetica', 'bold').setFontSize(20).setTextColor(...AZUL).text('PLASTIFIESTA', 50, 22)
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...OSCURO).text('Distribuidora de desechables', 50, 28)

  doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(...AZUL).text(`COTIZACIÓN No. ${c.id}`, der, 20, { align: 'right' })
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...OSCURO)
  doc.text(`Fecha: ${fecha(c.fecha).slice(0, 10)}`, der, 27, { align: 'right' })
  doc.text(`Válida hasta: ${dmy(c.validaHasta)}`, der, 32, { align: 'right' })

  doc.setDrawColor(...AMARILLO).setLineWidth(1.2).line(15, 44, der, 44)

  doc.setFont('helvetica', 'bold').text('Cliente:', 15, 52)
  doc.setFont('helvetica', 'normal').text(nombreCliente(c), 33, 52)
  if (c.telefono) doc.text(`Tel. ${c.telefono}`, der, 52, { align: 'right' })
  doc.setFont('helvetica', 'bold').text('Atendió:', 15, 58)
  doc.setFont('helvetica', 'normal').text(`${c.usuario.nombre} ${c.usuario.apellido ?? ''}`.trim(), 33, 58)

  autoTable(doc, {
    startY: 64,
    margin: { left: 15, right: 15 },
    head: [['Cant.', 'Descripción', 'Precio', 'Subtotal']],
    body: c.detalles.map((d) => [d.cantidad.toLocaleString('es-GT'), descripcion(d), q(d.precioUnitario), q(d.subtotal)]),
    foot: [['', '', 'TOTAL', q(c.total)]],
    theme: 'striped',
    styles: { font: 'helvetica', fontSize: 10, textColor: OSCURO, cellPadding: 2.2 },
    headStyles: { fillColor: AZUL, textColor: 255 },
    footStyles: { fillColor: AMARILLO, textColor: OSCURO, fontStyle: 'bold', fontSize: 11 },
    columnStyles: {
      0: { halign: 'center', cellWidth: 18 },
      2: { halign: 'right', cellWidth: 32 },
      3: { halign: 'right', cellWidth: 34 },
    },
    didParseCell: (h) => {
      if ((h.section === 'head' || h.section === 'foot') && h.column.index >= 2) h.cell.styles.halign = 'right'
    },
  })

  let y = doc.lastAutoTable.finalY + 10
  if (c.observaciones) {
    doc.setFont('helvetica', 'bold').text('Observaciones:', 15, y)
    const lineas = doc.splitTextToSize(c.observaciones, ancho - 30)
    doc.setFont('helvetica', 'normal').text(lineas, 15, y + 5)
    y += 8 + lineas.length * 5
  }
  doc.setFontSize(8.5).setTextColor(90)
  doc.text(
    doc.splitTextToSize(
      'Precios en quetzales. Esta cotización no es factura y no aparta la mercadería: las existencias se confirman al realizar la compra. ' +
        `Después del ${dmy(c.validaHasta)} los precios pueden cambiar.`,
      ancho - 30,
    ),
    15,
    y,
  )
  return doc
}

export function textoWhatsApp(c) {
  return [
    `*Cotización No. ${c.id} - Plastifiesta*`,
    `Cliente: ${nombreCliente(c)}`,
    '',
    ...c.detalles.map((d) => `• ${d.cantidad} ${descripcion(d)}: ${q(d.subtotal)}`),
    '',
    `*Total: ${q(c.total)}*`,
    `Válida hasta el ${dmy(c.validaHasta)}.`,
  ].join('\n')
}

/** 8 dígitos = número de Guatemala: se le antepone 502. Sin número, WhatsApp pide elegir el contacto. */
export const telefonoWa = (t) => {
  const d = (t ?? '').replace(/\D/g, '')
  return d.length === 8 ? `502${d}` : d
}
