import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
  PieChart,
  Pie,
} from "recharts";
import { ClipboardList, Activity } from "lucide-react";
import "./EventChart.css";

/* theme colours */
const COLOR_TOTAL = "#009688";      // teal
const COLOR_UTILIZED = "#1e3a5f";   // deep blue
const COLOR_CURRENT = "#009688";
const COLOR_COMPLETED = "#1e3a5f";
const COLOR_EMPTY = "#e6efee";

/* small hook: true on phones */
const useIsMobile = (query = "(max-width: 600px)") => {
  const [match, setMatch] = useState(
    typeof window !== "undefined" ? window.matchMedia(query).matches : false
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = (e) => setMatch(e.matches);
    setMatch(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return match;
};

/**
 * Props
 *  - events:          normalized events list (needs eventCompletionDate as "YYYY-MM-DD")
 *  - remainingEvents: events still left in the plan (number | null)
 */
const EventChart = ({ events = [], remainingEvents = 0 }) => {
  const isMobile = useIsMobile();

  const { utilized, total, current, completed } = useMemo(() => {
    const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD (local)
    const used = events.length;
    const done = events.filter(
      (e) => e.eventCompletionDate && e.eventCompletionDate < today
    ).length;
    return {
      utilized: used,
      total: used + (Number(remainingEvents) || 0),
      completed: done,
      current: used - done,
    };
  }, [events, remainingEvents]);

  const barData = [
    { name: "Total Events", value: total, color: COLOR_TOTAL },
    { name: "Utilized Events", value: utilized, color: COLOR_UTILIZED },
  ];

  const hasStatusData = current + completed > 0;
  const donutData = hasStatusData
    ? [
        { name: "Current Event", value: current, color: COLOR_CURRENT },
        { name: "Completed Event", value: completed, color: COLOR_COMPLETED },
      ]
    : [{ name: "No events", value: 1, color: COLOR_EMPTY }];

  const axisMax = Math.max(5, total, utilized);

  return (
    <section className="ec-section">
      <h3 className="ec-title">Events Overview</h3>

      <div className="ec-grid">
        {/* ---------- Total vs Utilized ---------- */}
        <div className="ec-card">
          <div className="ec-card-head">
            <span className="ec-card-icon" aria-hidden="true">
              <ClipboardList size={20} />
            </span>
            <div>
              <h4 className="ec-card-title">Total vs Utilized</h4>
              <p className="ec-card-sub">Events in your plan compared with events created</p>
            </div>
          </div>

          <div className="ec-chart ec-chart-bar">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={barData}
                margin={{ top: 10, right: 36, left: 0, bottom: 4 }}
                barCategoryGap="30%"
              >
                <CartesianGrid horizontal={false} stroke="#e3ecea" />
                <XAxis
                  type="number"
                  domain={[0, axisMax]}
                  allowDecimals={false}
                  tick={{ fill: "#6b7280", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={isMobile ? 92 : 124}
                  tick={{ fill: "#374151", fontSize: isMobile ? 12 : 14, fontWeight: 600 }}
                  axisLine={{ stroke: "#cfe6e3" }}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(0,150,136,.08)" }}
                  contentStyle={{ borderRadius: 10, border: "1px solid #cfe6e3", fontSize: 13 }}
                  formatter={(v) => [v, "Events"]}
                />
                <Bar dataKey="value" barSize={isMobile ? 26 : 34} radius={[0, 10, 10, 0]}>
                  {barData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                  <LabelList
                    dataKey="value"
                    position="right"
                    style={{ fill: "#1e3a5f", fontWeight: 700, fontSize: 14 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ---------- Event Status (donut) ---------- */}
        <div className="ec-card">
          <div className="ec-card-head">
            <span className="ec-card-icon ec-card-icon-alt" aria-hidden="true">
              <Activity size={20} />
            </span>
            <div>
              <h4 className="ec-card-title">Event Status</h4>
              <p className="ec-card-sub">Current Event vs Completed Event</p>
            </div>
          </div>

          <div className="ec-chart ec-chart-donut">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="62%"
                  outerRadius="92%"
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={hasStatusData && current && completed ? 2 : 0}
                  stroke="none"
                  isAnimationActive
                >
                  {donutData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                {hasStatusData && (
                  <Tooltip
                    contentStyle={{ borderRadius: 10, border: "1px solid #cfe6e3", fontSize: 13 }}
                  />
                )}
              </PieChart>
            </ResponsiveContainer>

            <div className="ec-donut-center">
              <span className="ec-donut-count">{utilized}</span>
              <span className="ec-donut-label">EVENTS</span>
            </div>
          </div>

          <div className="ec-legend">
            <span className="ec-legend-item">
              <i className="ec-dot" style={{ background: COLOR_CURRENT }} />
              Current Event <b>({current})</b>
            </span>
            <span className="ec-legend-item">
              <i className="ec-dot" style={{ background: COLOR_COMPLETED }} />
              Completed Event <b>({completed})</b>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default EventChart;