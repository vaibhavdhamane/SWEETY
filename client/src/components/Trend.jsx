import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
export default function Trend({ report }) {
  const days = [];
  for (let day = 1; day <= Number(report.end.slice(-2)); day++) {
    const point = report.trend.find(
      (row) => Number(row.date.slice(-2)) === day,
    );
    days.push({ day, average: point?.average ?? null });
  }
  return (
    <div style={{ marginTop: 24 }}>
      <h3>Daily average · mg/dL</h3>
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={days} margin={{ top: 12, right: 14, bottom: 4 }}>
          <defs>
            <linearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="#11998a" stopOpacity=".24" />
              <stop offset="1" stopColor="#11998a" stopOpacity="0" />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="4 4" />
          <XAxis
            dataKey="day"
            tickLine={false}
            axisLine={false}
            fontSize={12}
          />
          <YAxis
            width={40}
            tickLine={false}
            axisLine={false}
            fontSize={12}
            domain={["auto", "auto"]}
          />
          <Tooltip
            labelFormatter={(day) => "Day " + day}
            formatter={(value) => [
              Number(value).toFixed(1) + " mg/dL",
              "Average",
            ]}
          />
          <Area
            type="linear"
            dataKey="average"
            stroke="#08786d"
            strokeWidth={2}
            fill="url(#fill)"
            dot={{ r: 3, fill: "#08786d" }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
      <details>
        <summary>View daily averages</summary>
        {report.trend.map((row) => (
          <p key={row.date}>
            {row.date} · {row.average.toFixed(1)} mg/dL
          </p>
        ))}
      </details>
    </div>
  );
}
