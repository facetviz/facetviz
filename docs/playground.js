import { FacetViz, FacetTable, FacetCard, pivotData, themed, onPageTheme } from "./site.js";
import { codeFor, kindOf, shareLink, unpackConfig } from "./playground-share.js";
import { EXAMPLES, TYPE_TO_EXAMPLE } from "./examples-data.js";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
const trellisMonths = ["Jan", "Feb", "Mar", "Apr"];
function trellisData(valueFn) {
  const out = [];
  for (const region of ["East", "West"])
    for (const cat of ["Tech", "Furniture"])
      for (const x of trellisMonths)
        out.push({ x, region, cat, y: valueFn() });
  return out;
}
function trellisBoxData() {
  const out = [];
  for (const region of ["East", "West"])
    for (const cat of ["Tech", "Furniture"])
      for (const x of ["A", "B", "C"]) {
        out.push({
          x,
          region,
          cat,
          min: 2,
          q1: 4 + Math.random() * 2,
          median: 6 + Math.random() * 2,
          q3: 8 + Math.random() * 2,
          max: 12,
        });
      }
  return out;
}

// -- Example configs (data-only JSON) --------------------------------------
const PRESETS = {
  "Column — grouped": {
    chart: { type: "column", height: 380 },
    title: { text: "Monthly sales" },
    subtitle: { text: "by region" },
    xAxis: { categories: months },
    yAxis: { title: { text: "Units" } },
    series: [
      { name: "North", data: [5, 3, 4, 7, 2, 6] },
      { name: "South", data: [2, 4, 6, 3, 5, 4] },
    ],
  },
  "Column — stacked": {
    chart: { type: "column", height: 380 },
    title: { text: "Stacked" },
    xAxis: { categories: months },
    series: [
      { name: "A", stacking: "normal", data: [5, 3, 4, 7, 2, 6] },
      { name: "B", stacking: "normal", data: [2, 4, 6, 3, 5, 4] },
      { name: "C", stacking: "normal", data: [3, 3, 3, 3, 3, 3] },
    ],
  },
  "Rotated x-axis labels": {
    chart: { type: "column", height: 380 },
    title: { text: "Sales by country" },
    xAxis: {
      categories: [
        "United States",
        "United Kingdom",
        "Germany",
        "France",
        "Japan",
        "Australia",
      ],
      labels: { rotation: -45 },
      title: { text: "Country" },
    },
    yAxis: { title: { text: "Units" } },
    series: [{ name: "Sales", data: [5, 3, 4, 7, 2, 6] }],
  },
  "Line / spline / step": {
    chart: { height: 380 },
    title: { text: "Line family" },
    xAxis: { categories: months },
    yAxis: { title: { text: "Value" } },
    series: [
      {
        type: "line",
        name: "Line",
        data: [3, 5, 4, 7, 6, 8],
        marker: { enabled: true },
      },
      { type: "spline", name: "Spline", data: [2, 4, 3, 6, 5, 7] },
      { type: "step", name: "Step", data: [1, 2, 2, 4, 3, 6] },
    ],
  },
  "Area — stacked": {
    chart: { type: "area", height: 380 },
    title: { text: "Stacked area" },
    xAxis: { categories: months },
    series: [
      {
        name: "A",
        stacking: "normal",
        fillColor: {
          linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
          stops: [[0, "#2caffe", 0.8], [1, "#2caffe", 0.15]],
        },
        data: [3, 4, 3, 5, 4, 6],
      },
      {
        name: "B",
        stacking: "normal",
        fillColor: {
          linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
          stops: [[0, "#544fc5", 0.8], [1, "#544fc5", 0.15]],
        },
        data: [2, 3, 4, 3, 5, 4],
      },
    ],
  },
  "Line with min/max range": {
    chart: { type: "line", height: 380 },
    title: { text: "Daily temperature" },
    xAxis: { categories: months },
    yAxis: { title: { text: "°C" } },
    tooltip: { shared: true },
    series: [
      {
        name: "Range",
        type: "arearange",
        color: "#2caffe",
        lineWidth: 0,
        data: [
          ["Jan", -3, 7],
          ["Feb", -1, 9],
          ["Mar", 2, 12],
          ["Apr", 5, 16],
          ["May", 9, 20],
          ["Jun", 13, 24],
        ],
      },
      {
        name: "Average",
        type: "line",
        color: "#4338ca",
        marker: { enabled: true },
        data: [2, 4, 7, 10, 14, 18],
      },
    ],
  },
  "Pie — with labels": {
    chart: { type: "pie", height: 380 },
    title: { text: "Browser share" },
    series: [
      {
        name: "Share",
        dataLabels: { enabled: true },
        data: [
          { name: "Chrome", y: 63 },
          { name: "Safari", y: 19 },
          { name: "Edge", y: 5 },
          { name: "Firefox", y: 4 },
          { name: "Other", y: 9 },
        ],
      },
    ],
  },
  "Formatter — currency / SI / %": {
    chart: { type: "column", height: 400 },
    title: { text: "Revenue by region" },
    xAxis: { categories: ["North", "South", "East", "West"] },
    yAxis: {
      title: { text: "USD" },
      labels: { format: "${value:,.0f}" },
    },
    tooltip: {
      format:
        "<b>{name}</b><br/>Revenue: {y:$,.0f}<br/>Share: {percentage:.1f}% of {total:$,.2s}",
    },
    series: [
      {
        name: "Revenue",
        dataLabels: {
          enabled: true,
          format: "{y:$,.1s} ({percentage:.0f}%)",
          fontWeight: "600",
        },
        data: [1250000, 1875000, 2340000, 3100000],
      },
    ],
  },
  "Formatter — dates on x-axis": {
    chart: { type: "line", height: 380 },
    title: { text: "Daily signups" },
    xAxis: { labels: { format: "{value:%b %d}" } },
    series: [
      {
        name: "Signups",
        marker: { enabled: true },
        dataLabels: { enabled: true, format: "{y:,.0f}" },
        data: [
          [Date.UTC(2026, 0, 1), 1200],
          [Date.UTC(2026, 0, 8), 1850],
          [Date.UTC(2026, 0, 15), 2400],
          [Date.UTC(2026, 0, 22), 2100],
          [Date.UTC(2026, 0, 29), 3050],
        ],
      },
    ],
  },
  "Donut — two dimensions": {
    chart: { type: "donut", height: 400 },
    title: { text: "Sessions" },
    series: [
      {
        name: "Sessions",
        innerSize: "35%",
        dimensions: ["Region", "Device"],
        dataLabels: { enabled: true, format: "{name}" },
        data: [
          { Region: "Americas", Device: "Mobile", y: 30 },
          { Region: "Americas", Device: "Desktop", y: 22 },
          { Region: "EMEA", Device: "Mobile", y: 24 },
          { Region: "EMEA", Device: "Desktop", y: 18 },
          { Region: "APAC", Device: "Mobile", y: 28 },
          { Region: "APAC", Device: "Desktop", y: 12 },
        ],
      },
    ],
  },
  "Pie — variable radius": {
    chart: { type: "pie", height: 400 },
    title: { text: "Share × intensity" },
    series: [
      {
        name: "V",
        dataLabels: { enabled: true, format: "{name}" },
        data: [
          { name: "A", y: 30, z: 100 },
          { name: "B", y: 25, z: 60 },
          { name: "C", y: 25, z: 90 },
          { name: "D", y: 20, z: 40 },
        ],
      },
    ],
  },
  Heatmap: {
    chart: { type: "heatmap", height: 360 },
    title: { text: "Activity" },
    series: [
      {
        name: "Activity",
        color: "#2caffe",
        data: [
          { x: "Mon", y: "AM", value: 74 },
          { x: "Mon", y: "PM", value: 40 },
          { x: "Tue", y: "AM", value: 38 },
          { x: "Tue", y: "PM", value: 55 },
          { x: "Wed", y: "AM", value: 35 },
          { x: "Wed", y: "PM", value: 89 },
          { x: "Thu", y: "AM", value: 53 },
          { x: "Thu", y: "PM", value: 27 },
          { x: "Fri", y: "AM", value: 19 },
          { x: "Fri", y: "PM", value: 45 },
        ],
      },
    ],
  },
  Gauge: {
    chart: { type: "gauge", height: 380 },
    title: { text: "Service health" },
    plotOptions: {
      gauge: {
        color: "#26a69a",
        markers: [{ value: 80, label: "Target", fontSize: 12 }],
      },
    },
    series: [
      {
        name: "Utilization",
        min: 0,
        max: 100,
        data: [
          { name: "API", y: 82 },
          { name: "Workers", y: 64 },
          { name: "Database", y: 91 },
        ],
      },
    ],
  },
  "Full-circle gauge": {
    chart: { type: "gauge", height: 380 },
    title: { text: "API capacity" },
    plotOptions: {
      gauge: {
        color: "#26a69a",
        roundedEnds: true,
        showMinLabel: false,
        markers: [{ value: 80, label: "Target", fontSize: 12 }],
      },
    },
    series: [
      {
        name: "Utilization",
        min: 0,
        max: 100,
        maxLabel: "100%",
        startAngle: -90,
        endAngle: 270,
        namePosition: "top",
        centerFormatter: (value) => `${value}%`,
        data: [{ name: "API", y: 82 }],
      },
    ],
  },
  Waterfall: {
    chart: { type: "waterfall", height: 380 },
    title: { text: "Cash flow" },
    xAxis: {
      categories: [
        "Start",
        "Sales",
        "Refunds",
        "Services",
        "Costs",
        "Net",
      ],
    },
    yAxis: { title: { text: "$k" } },
    series: [
      {
        name: "Flow",
        data: [
          { x: "Start", y: 120 },
          { x: "Sales", y: 80 },
          { x: "Refunds", y: -30 },
          { x: "Services", y: 45 },
          { x: "Costs", y: -60 },
          { x: "Net", isSum: true },
        ],
      },
    ],
  },
  Candlestick: {
    chart: { type: "candlestick", height: 380 },
    title: { text: "Price (OHLC)" },
    xAxis: { categories: months },
    yAxis: { title: { text: "Price" } },
    series: [
      {
        name: "ACME",
        data: [
          { x: "Jan", open: 100, high: 108, low: 98, close: 106 },
          { x: "Feb", open: 106, high: 110, low: 101, close: 103 },
          { x: "Mar", open: 103, high: 105, low: 95, close: 97 },
          { x: "Apr", open: 97, high: 104, low: 96, close: 102 },
          { x: "May", open: 102, high: 112, low: 100, close: 110 },
          { x: "Jun", open: 110, high: 114, low: 107, close: 108 },
        ],
      },
    ],
  },
  Boxplot: {
    chart: { type: "boxplot", height: 380 },
    title: { text: "Distributions" },
    xAxis: { categories: ["A", "B", "C", "D"] },
    series: [
      {
        name: "obs",
        boxColors: { lower: "#74c0fc", upper: "#f08c4b" },
        data: [
          { min: 2, q1: 4, median: 5, q3: 6.5, max: 8 },
          { min: 1, q1: 4.5, median: 6, q3: 8, max: 12 },
          { min: 3, q1: 5.5, median: 6, q3: 7.5, max: 10 },
          { min: 0, q1: 3, median: 6, q3: 9, max: 14 },
        ],
      },
    ],
  },
  Dumbbell: {
    chart: { type: "dumbbell", height: 380 },
    title: { text: "Change by category" },
    xAxis: { categories: ["A", "B", "C", "D", "E"] },
    yAxis: { title: { text: "Value" } },
    series: [
      {
        name: "Change",
        lowColor: "#adb5bd",
        highColor: "#2caffe",
        data: [
          ["A", 20, 45],
          ["B", 35, 30],
          ["C", 10, 55],
          ["D", 40, 60],
          ["E", 25, 35],
        ],
      },
    ],
  },
  "Dumbbell (inverted)": {
    chart: { type: "dumbbell", height: 380, inverted: true },
    title: { text: "Change by category" },
    xAxis: { categories: ["A", "B", "C", "D", "E"] },
    yAxis: { title: { text: "Value" } },
    series: [
      {
        name: "Change",
        lowColor: "#adb5bd",
        highColor: "#2caffe",
        data: [
          ["A", 45, 20],
          ["B", 30, 35],
          ["C", 55, 10],
          ["D", 60, 40],
          ["E", 35, 25],
        ],
      },
    ],
  },
  Lollipop: {
    chart: { type: "lollipop", height: 380 },
    title: { text: "Monthly change" },
    xAxis: { categories: months },
    yAxis: { title: { text: "Units" } },
    series: [
      {
        name: "Sales",
        dataLabels: { enabled: true },
        data: [5, -3, 8, 6, -2, 4],
      },
    ],
  },
  Slope: {
    chart: { type: "slope", height: 380 },
    title: { text: "Share of segment: 2020 vs 2024" },
    xAxis: { categories: ["2020", "2024"] },
    yAxis: { title: { text: "Share %" } },
    series: [
      {
        name: "Product A",
        dataLabels: { enabled: true },
        data: [30, 45],
      },
      {
        name: "Product B",
        dataLabels: { enabled: true },
        data: [50, 32],
      },
      {
        name: "Product C",
        dataLabels: { enabled: true },
        data: [20, 38],
      },
    ],
  },
  Sparkline: {
    chart: { type: "sparkline", height: 380 },
    series: [
      {
        name: "Trend",
        sparkline: { min: true, max: true },
        data: [5, 8, 6, 9, 12, 10, 14, 13, 16],
      },
    ],
  },
  "Charts in table cells": {
    caption: "Product performance",
    rows: [
      {
        product: "Atlas",
        revenue: {
          value: 128400,
          color: "#b91c1c",
          backgroundColor: "#fef2f2",
          fontWeight: 900,
        },
        growth: {
          value: 12.4,
          prefix: "+",
          suffix: "%",
          color: "#16a34a",
          fontWeight: 700,
        },
        trend: [64, 69, 72, 70, 78, 82, 86, 91, 96, 104, 112, 128],
      },
      {
        product: "Beacon",
        revenue: 86900,
        growth: "+7.1%",
        trend: [48, 51, 49, 54, 58, 57, 61, 63, 60, 66, 72, 87],
      },
      {
        product: "Comet",
        revenue: 54200,
        growth: "−2.8%",
        trend: [38, 41, 45, 43, 47, 50, 49, 46, 44, 48, 52, 54],
      },
      {
        product: "Delta",
        revenue: 97600,
        growth: "+15.2%",
        trend: [52, 55, 59, 63, 61, 68, 72, 75, 81, 86, 91, 98],
      },
      {
        product: "Echo",
        revenue: 43700,
        growth: "−5.4%",
        trend: [49, 47, 50, 48, 46, 45, 47, 44, 43, 45, 42, 44],
      },
      {
        product: "Flux",
        revenue: 71300,
        growth: "+3.6%",
        trend: [57, 60, 58, 62, 65, 63, 67, 69, 68, 72, 70, 71],
      },
    ],
    columns: [
      { key: "product", header: "Product", width: 120, horizontalAlign: "left", verticalAlign: "top", sortable: true, filterable: { placeholder: "Find product" } },
      {
        key: "revenue",
        header: "Revenue",
        width: 110,
        horizontalAlign: "right",
        verticalAlign: "bottom",
        format: "{value:$,.0f}",
        sortable: true,
        filterable: true,
        style: { color: "#1d4ed8" },
        headerStyle: { backgroundColor: "#dbeafe", color: "#1e3a8a" },
      },
      { key: "growth", header: "YoY", width: 80, horizontalAlign: "center", verticalAlign: "middle", filterable: true, style: { fontWeight: 600 } },
      {
        key: "trend",
        header: "12-month trend",
        width: 240,
        chart: {
          type: "sparkline",
          height: 38,
          scale: "shared",
          options: {
            plotOptions: {
              sparkline: {
                color: "#6366f1",
                lineWidth: 2,
                sparkline: { min: true, max: true },
              },
            },
            tooltip: { valuePrefix: "$", valueSuffix: "k" },
          },
        },
      },
    ],
    pagination: {
      pageSize: 3,
      pageSizeOptions: [3, 6],
      align: "right",
    },
    style: {
      headerCell: { fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.04em" },
      sortIndicator: { color: "#6366f1" },
      filterIndicator: { color: "#6366f1" },
      pagination: { fontSize: "11px" },
      paginationButton: { padding: "3px 7px" },
      activePageButton: { background: "#6366f1" },
    },
  },
  "Multi-series charts in table cells": {
    caption: "Quarterly actual versus target",
    rows: [
      {
        product: "Atlas",
        comparison: [
          { type: "column", name: "Actual", color: "#6366f1", data: [22, 28, 31, 38] },
          { type: "line", name: "Target", color: "#f97316", lineWidth: 2, marker: { enabled: true }, data: [24, 27, 33, 36] },
        ],
      },
      {
        product: "Beacon",
        comparison: [
          { type: "column", name: "Actual", color: "#6366f1", data: [18, 24, 23, 30] },
          { type: "line", name: "Target", color: "#f97316", lineWidth: 2, marker: { enabled: true }, data: [20, 22, 26, 29] },
        ],
      },
    ],
    columns: [
      { key: "product", header: "Product", width: 120, sortable: true },
      {
        key: "comparison",
        header: "Actual + target",
        width: 360,
        chart: {
          type: "column",
          height: 104,
          minWidth: 280,
          scale: "shared",
          series: "value",
          options: {
            xAxis: { categories: ["Q1", "Q2", "Q3", "Q4"] },
            legend: { enabled: true, align: "center" },
            tooltip: { shared: true, valueSuffix: "k" },
          },
        },
      },
    ],
    style: {
      headerCell: { fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.04em" },
      sortIndicator: { color: "#6366f1" },
    },
  },
  "Pre-grouped rows with subtotals": {
    caption: "Category sales summary",
    rows: [
      { category: "Beverages", product: "Bread", city: "Bengaluru", unitPrice: 86.29, revenue: 949.19, rowType: "detail", groupPath: ["Beverages", "Bread"] },
      { category: "Beverages", product: "Bread", city: "Chennai", unitPrice: 1128.37, revenue: 36797.68, rowType: "detail", groupPath: ["Beverages", "Bread"] },
      { category: "Beverages", product: "Bread — subtotal", city: "", unitPrice: 1214.66, revenue: 37746.87, rowType: "subtotal", groupPath: ["Beverages", "Bread"] },
      { category: "Beverages — subtotal", product: "", city: "", unitPrice: 1214.66, revenue: 37746.87, rowType: "subtotal", groupPath: ["Beverages"] },
      { category: "Grocery", product: "Bread", city: "Chennai", unitPrice: 442.04, revenue: 13261.2, rowType: "detail", groupPath: ["Grocery", "Bread"] },
      { category: "Grocery", product: "Bread — subtotal", city: "", unitPrice: 442.04, revenue: 13261.2, rowType: "subtotal", groupPath: ["Grocery", "Bread"] },
      { category: "Grocery", product: "Detergent", city: "Chennai", unitPrice: 537.24, revenue: 8189.82, rowType: "detail", groupPath: ["Grocery", "Detergent"] },
      { category: "Grocery", product: "Detergent — subtotal", city: "", unitPrice: 537.24, revenue: 8189.82, rowType: "subtotal", groupPath: ["Grocery", "Detergent"] },
      { category: "Grocery — subtotal", product: "", city: "", unitPrice: 979.28, revenue: 21451.02, rowType: "subtotal", groupPath: ["Grocery"] },
      { category: "Grand total", product: "", city: "", unitPrice: 2193.94, revenue: 59197.89, rowType: "grandTotal", groupPath: [] },
    ],
    columns: [
      { key: "category", header: "Category" },
      { key: "product", header: "Product" },
      { key: "city", header: "City" },
      { key: "unitPrice", header: "SUM(UnitPrice)", role: "value", format: "{value:,.2f}" },
      { key: "revenue", header: "SUM(Revenue)", role: "value", format: "{value:,.2f}", sortable: true },
      {
        key: "revenue",
        header: "Revenue chart",
        role: "value",
        width: 180,
        chart: {
          type: "bar",
          height: 28,
          scale: "shared",
          options: {
            plotOptions: { bar: { color: "#6366f1", borderRadius: 4 } },
            tooltip: { valuePrefix: "$" },
          },
        },
      },
    ],
    layout: { rowDensity: "comfortable", wrapText: false },
    appearance: {
      rowsAndColumns: { highlightRowOnHover: true, hoverColor: "#eef2ff" },
      borders: { horizontalBorders: true, borderColor: "#e2e8f0" },
    },
    style: {
      subtotalRow: { backgroundColor: "var(--panel-2, #f8fafc)", color: "var(--text, #334155)", fontWeight: 700 },
      grandTotalRow: { backgroundColor: "color-mix(in srgb, var(--panel, #fff) 86%, #6366f1 14%)", color: "var(--text, #0f172a)", fontWeight: 800 },
    },
  },
  "Precomputed average grand total": {
    caption: "Average unit price by category",
    rows: [
      { category: "Beverages", product: "Bread", city: "Bengaluru", unitPrice: 10, rowType: "detail", groupPath: ["Beverages", "Bread"] },
      { category: "Beverages", product: "Bread", city: "Chennai", unitPrice: 20, rowType: "detail", groupPath: ["Beverages", "Bread"] },
      { category: "Beverages", product: "Bread — subtotal", city: "", unitPrice: 15, rowType: "subtotal", groupPath: ["Beverages", "Bread"] },
      { category: "Beverages — subtotal", product: "", city: "", unitPrice: 15, rowType: "subtotal", groupPath: ["Beverages"] },
      { category: "Grocery", product: "Bread", city: "Chennai", unitPrice: 100, rowType: "detail", groupPath: ["Grocery", "Bread"] },
      { category: "Grocery", product: "Bread — subtotal", city: "", unitPrice: 100, rowType: "subtotal", groupPath: ["Grocery", "Bread"] },
      { category: "Grocery — subtotal", product: "", city: "", unitPrice: 100, rowType: "subtotal", groupPath: ["Grocery"] },
      { category: "Grand average", product: "", city: "", unitPrice: 43.33, rowType: "grandTotal", groupPath: [] },
    ],
    columns: [
      { key: "category", header: "Category" },
      { key: "product", header: "Product" },
      { key: "city", header: "City" },
      {
        key: "unitPrice",
        header: "AVG(UnitPrice)",
        role: "value",
        format: "{value:,.2f}",
        sortable: true,
      },
    ],
    layout: { rowDensity: "comfortable", wrapText: false },
    appearance: {
      rowsAndColumns: { highlightRowOnHover: true, hoverColor: "#eef2ff" },
      borders: { horizontalBorders: true, borderColor: "#e2e8f0" },
    },
    style: {
      subtotalRow: { backgroundColor: "var(--panel-2, #f8fafc)", color: "var(--text, #334155)", fontWeight: 700 },
      grandTotalRow: { backgroundColor: "color-mix(in srgb, var(--panel, #fff) 86%, #6366f1 14%)", color: "var(--text, #0f172a)", fontWeight: 800 },
    },
  },
  "Multi-level headers with nested measures": {
    caption: "Revenue and average price by city",
    ...pivotData(
      [
        { category: "Beverages", product: "Bread", city: "Bengaluru", unitPrice: 86.29, revenue: 949.19 },
        { category: "Beverages", product: "Bread", city: "Chennai", unitPrice: 1128.37, revenue: 36797.68 },
        { category: "Grocery", product: "Bread", city: "Chennai", unitPrice: 442.04, revenue: 13261.2 },
        { category: "Grocery", product: "Detergent", city: "Chennai", unitPrice: 537.24, revenue: 8189.82 },
      ],
      {
        rows: [
          { key: "category", header: "Category" },
          { key: "product", header: "Product" },
        ],
        columns: [
          { key: "city", order: ["Bengaluru", "Chennai"] },
        ],
        measures: [
          { key: "revenue", header: "Revenue", aggregate: "sum", format: "{value:,.2f}", sortable: true },
          { key: "unitPrice", header: "Average Price", aggregate: "average", format: "{value:,.2f}", sortable: true },
        ],
        subtotals: true,
        grandTotals: true,
        emptyValue: null,
      },
    ),
    layout: { rowDensity: "comfortable", wrapText: false, freezeHeaderRow: true },
    appearance: {
      rowsAndColumns: { displayEmptyCellAs: "—", valueAlignment: "right", highlightRowOnHover: true, hoverColor: "#eef2ff" },
      borders: { horizontalBorders: true, verticalBorders: true, borderColor: "#e2e8f0" },
    },
    style: {
      columnGroupHeader: { textAlign: "center", fontWeight: 800 },
      subtotalRow: { backgroundColor: "var(--panel-2, #f8fafc)", fontWeight: 700 },
      grandTotalRow: { backgroundColor: "color-mix(in srgb, var(--panel, #fff) 86%, #6366f1 14%)", fontWeight: 800 },
    },
  },
  "Pivot table with bar chart cells": {
    caption: "City revenue with in-cell bars",
    rows: [
      { category: "Beverages", product: "Bread", bengaluruRevenue: 949.19, chennaiRevenue: 36797.68, rowType: "detail", groupPath: ["Beverages"] },
      { category: "Grocery", product: "Bread", bengaluruRevenue: 0, chennaiRevenue: 13261.2, rowType: "detail", groupPath: ["Grocery"] },
      { category: "Grocery", product: "Detergent", bengaluruRevenue: 0, chennaiRevenue: 8189.82, rowType: "detail", groupPath: ["Grocery"] },
      { category: "Grand total", product: "", bengaluruRevenue: 949.19, chennaiRevenue: 58248.7, rowType: "grandTotal", groupPath: [] },
    ],
    columns: [
      { key: "category", header: "Category", width: 150 },
      { key: "product", header: "Product", width: 110 },
      {
        header: "Bengaluru",
        columns: [
          { key: "bengaluruRevenue", header: "Revenue", role: "value", format: "{value:$,.2f}", sortable: true },
          {
            key: "bengaluruRevenue",
            header: "Revenue bar",
            role: "value",
            width: 170,
            chart: {
              type: "bar",
              height: 30,
              minWidth: 140,
              scale: "shared",
              options: {
                plotOptions: { bar: { color: "#6366f1", borderRadius: 4 } },
                tooltip: { valuePrefix: "$", valueDecimals: 2 },
              },
            },
          },
        ],
      },
      {
        header: "Chennai",
        columns: [
          { key: "chennaiRevenue", header: "Revenue", role: "value", format: "{value:$,.2f}", sortable: true },
          {
            key: "chennaiRevenue",
            header: "Revenue bar",
            role: "value",
            width: 170,
            chart: {
              type: "bar",
              height: 30,
              minWidth: 140,
              scale: "shared",
              options: {
                plotOptions: { bar: { color: "#14b8a6", borderRadius: 4 } },
                tooltip: { valuePrefix: "$", valueDecimals: 2 },
              },
            },
          },
        ],
      },
    ],
    layout: { rowDensity: "compact", wrapText: false },
    appearance: {
      rowsAndColumns: { valueAlignment: "right", highlightRowOnHover: true, hoverColor: "#eef2ff" },
      borders: { horizontalBorders: true, verticalBorders: true, borderColor: "#e2e8f0" },
    },
    style: {
      columnGroupHeader: { textAlign: "center", fontWeight: 800 },
      grandTotalRow: { backgroundColor: "color-mix(in srgb, var(--panel, #fff) 86%, #6366f1 14%)", fontWeight: 800 },
    },
  },
  "Fully customized FacetTable": {
    caption: "Regional product performance",
    rows: [
      { region: "North America", product: "Atlas Enterprise", revenue: 128400, margin: 0.284, notes: null, trend: [18, 22, 24, 29, 31, 38], status: "Ahead" },
      { region: "Europe", product: "Beacon Cloud", revenue: 86900, margin: 0.219, notes: "Renewal due next quarter", trend: [14, 17, 16, 21, 24, 27], status: "On track" },
      { region: "Asia Pacific", product: "Comet Mobile", revenue: 54200, margin: 0.176, notes: null, trend: [12, 15, 18, 17, 20, 22], status: "Watch" },
      { region: "Latin America", product: "Delta Services", revenue: 97600, margin: 0.251, notes: "New partner channel", trend: [16, 19, 23, 25, 28, 32], status: "Ahead" },
      { region: "Middle East", product: "Echo Analytics", revenue: 43700, margin: 0.143, notes: null, trend: [13, 12, 15, 14, 16, 17], status: "Watch" },
      { region: "Africa", product: "Flux Commerce", revenue: 71300, margin: 0.198, notes: "Pilot market expansion", trend: [11, 14, 13, 18, 20, 24], status: "On track" },
    ],
    columns: [
      { key: "region", header: "Region", role: "dimension", width: 150, sortable: true },
      { key: "product", header: "Product", role: "dimension", width: 170, sortable: true },
      { key: "revenue", header: "Revenue", role: "value", width: 115, format: "{value:$,.0f}", sortable: true },
      { key: "margin", header: "Margin", role: "value", width: 90, format: "{value:.1%}" },
      { key: "notes", header: "Notes", role: "dimension", width: 190 },
      { key: "trend", header: "Trend", role: "value", width: 190, chart: { height: 30, minWidth: 150, scale: "shared" } },
      { key: "status", header: "Status", role: "dimension", width: 100 },
    ],
    layout: {
      tableLayout: "fixed",
      rowDensity: "compact",
      bodyTextSize: 12,
      showHeaderRow: true,
      wrapText: false,
      freezeHeaderRow: true,
      freezeFirstColumn: true,
    },
    appearance: {
      headerRow: {
        fillColor: "#312e81",
        textColor: "#ffffff",
        textSize: 11,
        alignment: "center",
        bold: true,
        italic: true,
      },
      rowsAndColumns: {
        textColor: "#1f2937",
        rowFill: "#ffffff",
        dimensionAlignment: "left",
        valueAlignment: "right",
        displayEmptyCellAs: "—",
        bandedRows: true,
        bandedRowsAlternateColor: "#f8fafc",
        bandedColumns: true,
        bandedColumnsAlternateColor: "#eef2ff",
        emphasizeFirstColumn: true,
        emphasizeLastColumn: true,
        highlightRowOnHover: true,
        hoverColor: "#e0e7ff",
      },
      borders: {
        horizontalBorders: true,
        verticalBorders: true,
        outsideBorder: true,
        borderColor: "#c7d2fe",
        borderWidth: 1,
      },
    },
    style: {
      root: { maxHeight: 250, borderRadius: 6 },
      table: { minWidth: 1005 },
    },
  },
  "Column range — rounded": {
    chart: { type: "columnrange", height: 380 },
    title: { text: "Temp range" },
    xAxis: { categories: months },
    yAxis: { title: { text: "°C" } },
    series: [
      {
        name: "Range",
        color: "#fe6a35",
        data: [
          ["Jan", -2, 7],
          ["Feb", -1, 9],
          ["Mar", 2, 12],
          ["Apr", 5, 16],
          ["May", 9, 20],
          ["Jun", 13, 24],
        ],
      },
    ],
  },
  "Radial bar": {
    chart: { type: "radialbar", height: 380 },
    title: { text: "Activity" },
    series: [
      {
        name: "Goals",
        data: [
          { name: "Move", y: 80 },
          { name: "Exercise", y: 55 },
          { name: "Stand", y: 95 },
        ],
      },
    ],
  },
  "Radial bar — stacked": {
    chart: { type: "radialbar", height: 380 },
    title: { text: "Half-circle activity progress" },
    plotOptions: {
      radialbar: { startAngle: -90, endAngle: 90 },
    },
    series: [
      {
        name: "Completed",
        stacking: "normal",
        data: [
          { name: "Move", y: 60 },
          { name: "Exercise", y: 35 },
          { name: "Stand", y: 75 },
        ],
      },
      {
        name: "Remaining",
        stacking: "normal",
        data: [
          { name: "Move", y: 20 },
          { name: "Exercise", y: 20 },
          { name: "Stand", y: 20 },
        ],
      },
    ],
  },
  Funnel: {
    chart: { type: "funnel", height: 400 },
    title: { text: "Conversion" },
    legend: { enabled: false },
    series: [
      {
        name: "Users",
        data: [
          { name: "Visits", y: 1500 },
          { name: "Signups", y: 900 },
          { name: "Trials", y: 500 },
          { name: "Paid", y: 220 },
        ],
      },
    ],
  },
  Bullet: {
    chart: { type: "bullet", height: 360 },
    title: { text: "KPIs vs target" },
    series: [
      {
        name: "KPI",
        data: [
          {
            name: "Revenue",
            y: 275,
            target: 250,
            ranges: [150, 225, 300],
          },
          { name: "Profit", y: 22, target: 26, ranges: [20, 25, 30] },
          {
            name: "Orders",
            y: 1650,
            target: 2000,
            ranges: [1400, 2000, 2500],
          },
        ],
      },
    ],
  },
  Treegraph: {
    chart: { type: "treegraph", height: 380 },
    title: { text: "Org chart" },
    series: [
      {
        name: "Org",
        data: [
          { id: "ceo", name: "CEO" },
          { id: "cto", parent: "ceo", name: "CTO" },
          { id: "cfo", parent: "ceo", name: "CFO" },
          { id: "eng", parent: "cto", name: "Eng" },
          { id: "qa", parent: "cto", name: "QA" },
          { id: "fin", parent: "cfo", name: "Finance" },
        ],
      },
    ],
  },
  Timeline: {
    chart: { type: "timeline", height: 340 },
    title: { text: "Roadmap" },
    series: [
      {
        name: "Milestones",
        data: [
          { x: "2023", name: "Kickoff" },
          { x: "2024", name: "Beta" },
          { x: "2025", name: "GA" },
          { x: "2026", name: "v2" },
        ],
      },
    ],
  },
  "Nested x-axis": {
    chart: { type: "column", height: 400 },
    title: { text: "Sales by Region ▸ Category" },
    xAxis: {
      dimensions: ["Region", "Category"],
      aggregate: "sum",
      opposite: true,
    },
    yAxis: { title: { text: "Sum of Sales" } },
    series: [
      {
        name: "Sales",
        data: [
          { Region: "East", Category: "Tech", y: 25 },
          { Region: "East", Category: "Furniture", y: 14 },
          { Region: "East", Category: "Office", y: 27 },
          { Region: "West", Category: "Tech", y: 25 },
          { Region: "West", Category: "Furniture", y: 30 },
          { Region: "West", Category: "Office", y: 27 },
          { Region: "Central", Category: "Tech", y: 17 },
          { Region: "Central", Category: "Furniture", y: 22 },
          { Region: "Central", Category: "Office", y: 22 },
        ],
      },
    ],
  },
  "Nested x-axis (per-group order)": {
    chart: { type: "column", height: 400 },
    title: { text: "Sales by Region ▸ Category" },
    xAxis: { dimensions: ["Region", "Category"], aggregate: "sum" },
    yAxis: { title: { text: "Sum of Sales" } },
    series: [
      {
        name: "Sales",
        data: [
          { Region: "East", Category: "Tech", y: 25 },
          { Region: "East", Category: "Furniture", y: 14 },
          { Region: "East", Category: "Office", y: 27 },
          { Region: "West", Category: "Office", y: 27 },
          { Region: "West", Category: "Tech", y: 25 },
          { Region: "West", Category: "Furniture", y: 30 },
          { Region: "Central", Category: "Furniture", y: 22 },
          { Region: "Central", Category: "Office", y: 22 },
          { Region: "Central", Category: "Tech", y: 17 },
        ],
      },
    ],
  },
  "Nested x-axis (horizontal bar)": {
    chart: { type: "bar", height: 400 },
    title: { text: "Sales by Region ▸ Category" },
    xAxis: { dimensions: ["Region", "Category"], aggregate: "sum" },
    yAxis: { title: { text: "Sum of Sales" } },
    series: [
      {
        name: "Sales",
        data: [
          { Region: "East", Category: "Tech", y: 25 },
          { Region: "East", Category: "Furniture", y: 14 },
          { Region: "East", Category: "Office", y: 27 },
          { Region: "West", Category: "Tech", y: 25 },
          { Region: "West", Category: "Furniture", y: 30 },
          { Region: "West", Category: "Office", y: 27 },
          { Region: "Central", Category: "Tech", y: 17 },
          { Region: "Central", Category: "Furniture", y: 22 },
          { Region: "Central", Category: "Office", y: 22 },
        ],
      },
    ],
  },
  "Nested x-axis + line": {
    chart: { type: "column", height: 400 },
    title: { text: "Sales by Region ▸ Category" },
    xAxis: {
      dimensions: ["Region", "Category"],
      aggregate: "sum",
      opposite: true,
    },
    yAxis: { title: { text: "Sum of Sales" } },
    series: [
      {
        name: "Sales",
        data: [
          { Region: "East", Category: "Tech", y: 25 },
          { Region: "East", Category: "Furniture", y: 14 },
          { Region: "East", Category: "Office", y: 27 },
          { Region: "West", Category: "Tech", y: 25 },
          { Region: "West", Category: "Furniture", y: 30 },
          { Region: "West", Category: "Office", y: 27 },
          { Region: "Central", Category: "Tech", y: 17 },
          { Region: "Central", Category: "Furniture", y: 22 },
          { Region: "Central", Category: "Office", y: 22 },
        ],
      },
      {
        name: "Trend",
        type: "line",
        marker: { enabled: true },
        data: [
          { Region: "East", Category: "Tech", y: 25 },
          { Region: "East", Category: "Furniture", y: 14 },
          { Region: "East", Category: "Office", y: 27 },
          { Region: "West", Category: "Tech", y: 25 },
          { Region: "West", Category: "Furniture", y: 30 },
          { Region: "West", Category: "Office", y: 27 },
          { Region: "Central", Category: "Tech", y: 17 },
          { Region: "Central", Category: "Furniture", y: 22 },
          { Region: "Central", Category: "Office", y: 22 },
        ],
      },
    ],
  },
  "Boost — 30k scatter (canvas)": {
    chart: { type: "scatter", height: 400 },
    title: { text: "30,000 points on one canvas" },
    xAxis: { title: { text: "x" } },
    yAxis: { title: { text: "y" } },
    series: [
      {
        name: "Cloud",
        color: "#2caffe",
        data: Array.from({ length: 30000 }, () => {
          const a = Math.random() * 6.28,
            r = Math.random() * 50;
          return [
            50 + r * Math.cos(a) + (Math.random() - 0.5) * 20,
            50 + r * Math.sin(a),
          ];
        }),
      },
    ],
  },
  Bubble: {
    chart: { type: "bubble", height: 380 },
    title: { text: "Bubble (x, y, z→size)" },
    xAxis: { title: { text: "GDP/capita" } },
    yAxis: { title: { text: "Life expectancy" } },
    series: [
      {
        name: "Countries",
        data: [
          { x: 12, y: 72, z: 80 },
          { x: 45, y: 81, z: 320 },
          { x: 28, y: 76, z: 140 },
          { x: 60, y: 83, z: 60 },
          { x: 8, y: 65, z: 210 },
          { x: 35, y: 79, z: 25 },
        ],
      },
    ],
  },
  Radar: {
    chart: { type: "radar", height: 400 },
    title: { text: "Skills" },
    xAxis: {
      categories: [
        "Speed",
        "Power",
        "Range",
        "Control",
        "Stamina",
        "Agility",
      ],
    },
    series: [
      { name: "Alpha", data: [8, 6, 7, 9, 5, 8] },
      { name: "Bravo", type: "area", data: [6, 8, 5, 6, 9, 6] },
    ],
  },
  Sunburst: {
    chart: { type: "sunburst", height: 400 },
    title: { text: "Org" },
    series: [
      {
        name: "Org",
        data: [
          { id: "eng", name: "Eng" },
          { id: "fe", parent: "eng", name: "FE", value: 8 },
          { id: "be", parent: "eng", name: "BE", value: 12 },
          { id: "sales", name: "Sales" },
          { id: "in", parent: "sales", name: "In", value: 6 },
          { id: "out", parent: "sales", name: "Out", value: 5 },
          { id: "ops", name: "Ops", value: 4 },
        ],
      },
    ],
  },
  Sankey: {
    chart: { type: "sankey", height: 380 },
    title: { text: "Energy flow" },
    legend: { enabled: false },
    series: [
      {
        name: "Flow",
        data: [
          { from: "Coal", to: "Grid", weight: 40 },
          { from: "Solar", to: "Grid", weight: 25 },
          { from: "Wind", to: "Grid", weight: 20 },
          { from: "Grid", to: "Homes", weight: 45 },
          { from: "Grid", to: "Industry", weight: 40 },
        ],
      },
    ],
  },
  Gantt: {
    chart: { type: "gantt", height: 300 },
    title: { text: "Project plan" },
    legend: { enabled: false },
    series: [
      {
        name: "Tasks",
        data: [
          {
            name: "Research",
            start: Date.UTC(2026, 0, 1),
            end: Date.UTC(2026, 0, 10),
          },
          {
            name: "Design",
            start: Date.UTC(2026, 0, 8),
            end: Date.UTC(2026, 0, 20),
          },
          {
            name: "Build",
            start: Date.UTC(2026, 0, 18),
            end: Date.UTC(2026, 1, 10),
          },
          {
            name: "Launch",
            start: Date.UTC(2026, 1, 8),
            end: Date.UTC(2026, 1, 14),
          },
        ],
      },
    ],
  },
  Marimekko: {
    chart: { type: "marimekko", height: 380 },
    title: { text: "Share by segment" },
    xAxis: { categories: ["Enterprise", "SMB", "Consumer"] },
    series: [
      { name: "Product A", data: [40, 20, 10] },
      { name: "Product B", data: [25, 30, 25] },
      { name: "Product C", data: [15, 25, 45] },
    ],
  },
  "Dashboard starter": {
    chart: { type: "column", height: 440 },
    title: { text: "Performance overview" },
    subtitle: { text: "Monthly revenue by region and product" },
    xAxis: { title: { text: "Month" } },
    yAxis: {
      title: { text: "Revenue" },
      labels: { format: "${value:,.0f}k" },
    },
    tooltip: { shared: true, format: "<b>{x}</b><br/>{name}: ${y:,.0f}k" },
    trellis: { columns: "cat", rows: "region" },
    series: [
      {
        name: "Revenue",
        data: trellisData(() => Math.round(40 + Math.random() * 60)),
      },
    ],
  },
  "Trellis table": {
    chart: { type: "column", height: 380 },
    title: { text: "Sales small multiples" },
    xAxis: { title: { text: "Month" } },
    yAxis: { title: { text: "Sales" } },
    trellis: { columns: "cat", rows: "region" },
    series: [
      {
        name: "Sales",
        data: trellisData(() => Math.round(2 + Math.random() * 8)),
      },
    ],
  },
  "Trellis table (dual axis)": {
    chart: { type: "column", height: 380 },
    title: { text: "Sales vs Margin % small multiples" },
    xAxis: { title: { text: "Month" } },
    yAxis: [
      { title: { text: "Sales" } },
      { title: { text: "Margin %" } },
    ],
    trellis: { columns: "cat", rows: "region" },
    series: [
      {
        name: "Sales",
        data: trellisData(() => Math.round(2 + Math.random() * 8)),
      },
      {
        type: "line",
        name: "Margin %",
        yAxis: 1,
        color: "#e8590c",
        marker: { enabled: true },
        data: trellisData(() => Math.round(40 + Math.random() * 20)),
      },
    ],
  },
  "Trellis table (stacked column)": {
    chart: { type: "column", height: 380 },
    title: { text: "Sales by team, small multiples" },
    xAxis: { title: { text: "Month" } },
    yAxis: { title: { text: "Sales" } },
    trellis: { columns: "cat", rows: "region" },
    series: [
      {
        name: "North",
        stacking: "normal",
        data: trellisData(() => Math.round(2 + Math.random() * 8)),
      },
      {
        name: "South",
        stacking: "normal",
        data: trellisData(() => Math.round(2 + Math.random() * 8)),
      },
    ],
  },
  "Trellis table (bar)": {
    chart: { type: "bar", height: 380 },
    title: { text: "Sales small multiples (horizontal)" },
    xAxis: { title: { text: "Month" } },
    yAxis: { title: { text: "Sales" } },
    trellis: { columns: "cat", rows: "region" },
    series: [
      {
        name: "Sales",
        data: trellisData(() => Math.round(2 + Math.random() * 8)),
      },
    ],
  },
  "Trellis table (boxplot)": {
    chart: { type: "boxplot", height: 380 },
    title: { text: "Distributions, small multiples" },
    yAxis: { title: { text: "Value" } },
    trellis: { columns: "cat", rows: "region" },
    series: [{ name: "Distribution", data: trellisBoxData() }],
  },
  "Datetime + zoom + crosshair": {
    chart: { type: "line", height: 380, zoom: "x" },
    title: { text: "Drag to zoom" },
    xAxis: { type: "datetime", crosshair: true },
    yAxis: { title: { text: "Value" } },
    tooltip: { shared: true, format: "{x:%b %d}<br/><b>{y}</b>" },
    series: [
      {
        name: "Signal",
        marker: { enabled: true },
        data: [
          [Date.UTC(2026, 0, 1), 52],
          [Date.UTC(2026, 0, 5), 61],
          [Date.UTC(2026, 0, 9), 74],
          [Date.UTC(2026, 0, 13), 68],
          [Date.UTC(2026, 0, 17), 80],
          [Date.UTC(2026, 0, 21), 72],
          [Date.UTC(2026, 0, 25), 88],
          [Date.UTC(2026, 0, 29), 79],
        ],
      },
    ],
  },
  "Drill-down": {
    chart: { type: "column", height: 380 },
    title: { text: "Fruit → varieties" },
    legend: { enabled: false },
    xAxis: { categories: ["Apples", "Pears", "Bananas"] },
    series: [
      {
        name: "Fruit",
        data: [
          { y: 12, name: "Apples", drilldown: "apples" },
          { y: 8, name: "Pears", drilldown: "pears" },
          { y: 15, name: "Bananas" },
        ],
      },
    ],
    drilldown: {
      series: [
        {
          id: "apples",
          name: "Apple varieties",
          data: [
            { x: "Gala", y: 5 },
            { x: "Fuji", y: 4 },
            { x: "Granny", y: 3 },
          ],
        },
        {
          id: "pears",
          name: "Pear varieties",
          data: [
            { x: "Bartlett", y: 5 },
            { x: "Bosc", y: 3 },
          ],
        },
      ],
    },
  },
  "Light theme": {
    chart: { type: "column", height: 380 },
    theme: "light",
    title: { text: "Monthly sales" },
    xAxis: { categories: months },
    yAxis: { title: { text: "Units" } },
    series: [
      { name: "North", data: [5, 3, 4, 7, 2, 6] },
      { name: "South", data: [2, 4, 6, 3, 5, 4] },
    ],
  },
  "Dark theme": {
    chart: { type: "column", height: 380 },
    theme: "dark",
    title: { text: "Monthly sales" },
    xAxis: { categories: months },
    yAxis: { title: { text: "Units" } },
    series: [
      { name: "North", data: [5, 3, 4, 7, 2, 6] },
      { name: "South", data: [2, 4, 6, 3, 5, 4] },
    ],
  },
};

const GROUPS = { Examples: Object.keys(PRESETS), "More chart types": [], "Metric cards": [] };
const add = (group, { title, cfg }) => {
  if (!Object.hasOwn(PRESETS, title)) GROUPS[group].push(title);
  PRESETS[title] = cfg;
};
// The chart types that none of the above draws, and the cards, come from
// the examples page.
const drawn = new Set(
  Object.values(PRESETS).flatMap((cfg) => [cfg.chart?.type, ...(cfg.series ?? []).map((s) => s.type)]),
);
for (const type of Object.keys(TYPE_TO_EXAMPLE).filter((type) => !drawn.has(type)))
  add("More chart types", EXAMPLES.find((example) => example.types.includes(type)));
for (const example of EXAMPLES.filter((entry) => entry.kind === "card")) add("Metric cards", example);

// -- Wiring ----------------------------------------------------------------
const editor = document.getElementById("editor");
const preview = document.getElementById("preview");
const errorEl = document.getElementById("error");
const statusEl = document.getElementById("status");
const presetSel = document.getElementById("preset");
const previewSizeEl = document.getElementById("previewSize");
const resetSizeBtn = document.getElementById("resetSize");
let previewInstance;

// Drag the preview's bottom-right corner (native CSS `resize`) to check
// how the chart behaves as its container shrinks or grows — FacetViz's
// own ResizeObserver (chart.reflow, on by default) picks up the change
// and re-renders automatically. This readout just mirrors the size back.
const sizeObserver = new ResizeObserver((entries) => {
  const { width, height } = entries[0].contentRect;
  previewSizeEl.textContent = `${Math.round(width)} × ${Math.round(height)}`;
});
sizeObserver.observe(preview);
resetSizeBtn.addEventListener("click", () => {
  preview.style.width = "";
  preview.style.height = "";
});

for (const [label, names] of Object.entries(GROUPS)) {
  const group = document.createElement("optgroup");
  group.label = label;
  group.append(...names.map((name) => new Option(name, name)));
  presetSel.append(group);
}

function setStatus(ok, msg) {
  statusEl.textContent = msg;
  statusEl.className = "status " + (ok ? "ok" : "err");
}

function render() {
  let config;
  try {
    config = JSON.parse(editor.value);
  } catch (e) {
    errorEl.textContent = "JSON parse error: " + e.message;
    errorEl.classList.add("show");
    setStatus(false, "invalid JSON");
    return;
  }
  try {
    previewInstance?.destroy();
    previewInstance = undefined;
    preview.innerHTML = "";
    const kind = kindOf(config);
    const isTable = kind === "FacetTable";
    const isCard = kind === "FacetCard";
    preview.classList.toggle("table-preview", isTable);
    previewInstance = isTable
      ? new FacetTable(preview, themed(config))
      : isCard
        ? new FacetCard(preview, themed(config))
        : new FacetViz(preview, themed(config));
    errorEl.classList.remove("show");
    setStatus(true, `${isTable ? "table" : isCard ? "card" : "chart"} rendered ✓`);
  } catch (e) {
    errorEl.textContent =
      "Render error: " + (e && e.message ? e.message : e);
    errorEl.classList.add("show");
    setStatus(false, "render error");
    console.error(e);
  }
}

// The address holds a config only as long as it is the one in the editor.
function forgetLink() {
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
}

function loadPreset(name) {
  editor.value = JSON.stringify(PRESETS[name], null, 2);
  render();
}

// Debounced live update.
let timer;
editor.addEventListener("input", () => {
  forgetLink();
  clearTimeout(timer);
  setStatus(true, "editing…");
  timer = setTimeout(render, 400);
});

// Tab inserts two spaces instead of moving focus.
editor.addEventListener("keydown", (e) => {
  if (e.key === "Tab") {
    e.preventDefault();
    const s = editor.selectionStart,
      en = editor.selectionEnd;
    editor.value =
      editor.value.slice(0, s) + "  " + editor.value.slice(en);
    editor.selectionStart = editor.selectionEnd = s + 2;
  } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
    e.preventDefault();
    render();
  }
});

document.getElementById("run").addEventListener("click", render);
document.getElementById("format").addEventListener("click", () => {
  try {
    editor.value = JSON.stringify(JSON.parse(editor.value), null, 2);
    render();
  } catch (e) {
    setStatus(false, "invalid JSON");
  }
});
presetSel.addEventListener("change", () => {
  forgetLink();
  loadPreset(presetSel.value);
});

/** The config in the editor, or `undefined` after saying what is wrong with it. */
function editedConfig() {
  try {
    const config = JSON.parse(editor.value);
    if (config && typeof config === "object" && !Array.isArray(config)) return config;
  } catch {
    // Said below.
  }
  setStatus(false, "fix the JSON first");
}

/** Copy the text that is on its way. Safari needs the promise, not its result, to see the click behind it. */
async function copy(text) {
  try {
    await navigator.clipboard.write([
      new ClipboardItem({ "text/plain": text.then((t) => new Blob([t], { type: "text/plain" })) }),
    ]);
    return true;
  } catch {
    return false;
  }
}

document.getElementById("copyCode").addEventListener("click", async () => {
  const config = editedConfig();
  if (!config) return;
  const copied = await copy(Promise.resolve(codeFor(config)));
  setStatus(copied, copied ? "code copied ✓" : "the browser did not allow copying");
});

document.getElementById("share").addEventListener("click", async () => {
  const config = editedConfig();
  if (!config) return;
  const link = shareLink(config, location.href);
  // A link that is too long is an error to the clipboard, which then keeps what it has.
  const copied = await copy(link.then((url) => url ?? Promise.reject(new Error("too long"))));
  const url = await link;
  if (!url) return setStatus(false, "too long for a link: copy the code instead");
  history.replaceState(null, "", url);
  setStatus(true, copied ? "link copied ✓" : "the link is in the address bar");
});

onPageTheme(render);

// Re-fit chart on resize.
let rs;
window.addEventListener("resize", () => {
  clearTimeout(rs);
  rs = setTimeout(render, 200);
});

// Initial load: a config handed over from the Examples page, else preset #1.
function loadHandoff() {
  try {
    const raw = sessionStorage.getItem("facetviz:playground");
    if (!raw) return false;
    sessionStorage.removeItem("facetviz:playground");
    const { title, cfg } = JSON.parse(raw);
    editor.value = JSON.stringify(cfg, null, 2);
    // Reflect it in the dropdown if it matches a preset name.
    if (title && [...presetSel.options].some((o) => o.value === title))
      presetSel.value = title;
    else presetSel.selectedIndex = -1;
    render();
    return true;
  } catch (e) {
    return false;
  }
}
function loadRequestedPreset() {
  const requested = new URLSearchParams(location.search).get("preset");
  if (!requested || !Object.hasOwn(PRESETS, requested)) return false;
  presetSel.value = requested;
  loadPreset(requested);
  return true;
}
async function loadShared() {
  const packed = /^#config=(.+)$/.exec(location.hash)?.[1];
  if (!packed) return false;
  try {
    editor.value = JSON.stringify(await unpackConfig(packed), null, 2);
    presetSel.selectedIndex = -1;
    render();
    return true;
  } catch {
    return undefined;
  }
}
async function load() {
  const shared = await loadShared();
  if (shared) return;
  if (!loadHandoff() && !loadRequestedPreset()) loadPreset(Object.keys(PRESETS)[0]);
  if (shared === undefined) {
    forgetLink();
    setStatus(false, "the link is damaged: this is an example");
  }
}
// A link opened while the playground is already there.
window.addEventListener("hashchange", () => { if (location.hash) load(); });
load();
