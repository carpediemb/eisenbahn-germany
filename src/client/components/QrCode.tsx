import React, { useMemo } from 'react';
import qrcode from 'qrcode-generator';

interface QrCodeProps {
  value: string;
  size?: number;
  label?: string;
}

export const QrCode: React.FC<QrCodeProps> = ({ value, size = 180, label = 'Room Join QR Code' }) => {
  const { modules, count } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    const grid: Array<{ x: number; y: number }> = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) {
          grid.push({ x: c, y: r });
        }
      }
    }
    return { modules: grid, count: n };
  }, [value]);

  const quiet = 3;
  const total = count + quiet * 2;

  return (
    <div className="qr-frame" data-testid="room-qr" aria-label={label}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${total} ${total}`}
        role="img"
        aria-label={label}
        shapeRendering="crispEdges"
      >
        <rect x={0} y={0} width={total} height={total} fill="#FFFDF7" rx={1.2} />
        {modules.map((m) => (
          <rect
            key={`${m.x}_${m.y}`}
            x={m.x + quiet}
            y={m.y + quiet}
            width={1}
            height={1}
            fill="#1D1914"
          />
        ))}
      </svg>
    </div>
  );
};
