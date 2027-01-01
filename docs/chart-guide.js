/**
 * Which chart answers which question. Every chart type is here once: a test
 * checks it. `types` share the advice; the first one of a question is drawn.
 */
export const QUESTIONS = [
  {
    id: 'compare', question: 'How do these compare?', topic: 'Compare',
    intro: 'Length on a common scale is what the eye compares best, so start with bars.',
    charts: [
      { name: 'Column or bar', types: ['column', 'bar'], use: 'You compare amounts between categories. Take bars when the names are long or there are many.', avoid: 'The x-axis is a long run of dates: a line shows the trend better.' },
      { name: 'Lollipop', types: ['lollipop'], use: 'There are many categories and solid columns would look heavy.', avoid: 'You need stacked or grouped values.' },
      { name: 'Tick', types: ['tick'], use: 'The values are close together and far from zero, such as response times.', avoid: 'Readers should compare the amounts from zero.' },
      { name: 'Dumbbell', types: ['dumbbell'], use: 'Each category has two values and the gap between them is the point.', avoid: 'There are more than two values for each category.' },
      { name: 'Butterfly', types: ['butterfly'], use: 'Two groups share the same categories, such as ages of men and women.', avoid: 'There are more than two groups.' },
      { name: 'Bullet', types: ['bullet'], use: 'Each measure has a target, and ranges that count as good or bad.', avoid: 'You want to show how the measure got there.' },
      { name: 'Gauge', types: ['gauge'], use: 'One value has a known lowest and highest value, and has to be read at a glance.', avoid: 'Several values must be compared: use bullet charts.' },
      { name: 'Radial bar', types: ['radialbar'], use: 'A few values go round a circle for looks, and the exact comparison matters less.', avoid: 'Close values must be told apart: outer bars look longer.' },
      { name: 'Radar', types: ['radar'], use: 'Two or three things are scored on the same 3 to 8 measures.', avoid: 'The measures have different units.' },
    ],
  },
  {
    id: 'trend', question: 'How does it change over time?', topic: 'Trend',
    intro: 'Put time on the x-axis, from left to right, and let a line join what belongs together.',
    charts: [
      { name: 'Line', types: ['line', 'spline'], use: 'A value changes over an ordered run, above all time. The spline is the same with curves.', avoid: 'The categories have no order: a line suggests one. Skip the curves when readers look for exact turning points.' },
      { name: 'Step', types: ['step'], use: 'The value holds until it changes, such as a price or a stock level.', avoid: 'The value changes gradually.' },
      { name: 'Area', types: ['area', 'areaspline'], use: 'The amount matters as much as its trend, or several parts add up to a total.', avoid: 'Areas that are not stacked would hide each other.' },
      { name: 'Sparkline', types: ['sparkline'], use: 'A small trend stands beside a number, in a card or a table.', avoid: 'Readers need the axis to read values.' },
      { name: 'Slope', types: ['slope'], use: 'Only the start and the end count, for a few series.', avoid: 'What happened between them matters, or many lines cross.' },
      { name: 'Bump', types: ['bump'], use: 'The question is who is ahead, and when that changed.', avoid: 'It matters by how much: ranks hide the distance.' },
      { name: 'Candlestick', types: ['candlestick'], use: 'You have the open, high, low and close of a price.', avoid: 'You have only one value a day: use a line.' },
      { name: 'Calendar', types: ['calendar'], use: 'There is one value a day, and weekdays or seasons may show a pattern.', avoid: 'The data is not daily.' },
      { name: 'Timeline', types: ['timeline'], use: 'You show events in their order.', avoid: 'The events have a length: use a Gantt chart.' },
      { name: 'Gantt', types: ['gantt'], use: 'Tasks have a start and an end.', avoid: 'Readers must see which task waits for which.' },
    ],
  },
  {
    id: 'share', question: 'What is it made of?', topic: 'Share',
    intro: 'These show the parts of a whole. Stacked columns do so too, and compare several wholes.',
    charts: [
      { name: 'Pie or donut', types: ['pie', 'donut'], use: 'There are 2 to 6 parts and one is clearly larger. A donut leaves room for the total.', avoid: 'The parts are many or nearly the same size: use bars.' },
      { name: 'Waffle', types: ['waffle'], use: 'One to four shares should be easy to count, square by square.', avoid: 'There are many parts, or shares under 1%.' },
      { name: 'Treemap', types: ['treemap'], use: 'There are many parts, perhaps in groups, and the large ones matter.', avoid: 'Parts of similar size must be ranked.' },
      { name: 'Sunburst', types: ['sunburst'], use: 'Parts have parts of their own, and the levels matter.', avoid: 'Readers compare parts in different branches.' },
      { name: 'Marimekko', types: ['marimekko'], use: 'The size of each column and its split both matter, such as markets and their vendors.', avoid: 'The columns are equally large: a stacked column is simpler.' },
      { name: 'Waterfall', types: ['waterfall'], use: 'Gains and losses lead from one total to the next.', avoid: 'The values do not add up to anything.' },
      { name: 'Decomposition tree', types: ['decomp'], use: 'Readers split a total themselves, one level at a time.', avoid: 'The result is printed or must be seen all at once.' },
    ],
  },
  {
    id: 'spread', question: 'How are the values spread?', topic: 'Spread',
    intro: 'An average hides a lot. These show the range, the middle, and what stands out.',
    charts: [
      { name: 'Histogram', types: ['histogram'], use: 'You have many raw numbers and want to see where they gather.', avoid: 'The values are counted already: use columns.' },
      { name: 'Boxplot', types: ['boxplot'], use: 'You compare the spread of several groups in little room.', avoid: 'Your readers don\'t know how to read one.' },
      { name: 'Jitter', types: ['jitter'], use: 'There are few enough values to show each one, by category.', avoid: 'There are thousands: the dots run together.' },
      { name: 'Error bars', types: ['errorbar'], use: 'A mean or an estimate has a margin. Draw them over columns or points.', avoid: 'You don\'t say what the margin is: readers will guess.' },
      { name: 'Range band', types: ['arearange', 'areasplinerange'], use: 'A low and a high value change over time, such as a forecast or the day\'s temperatures.', avoid: 'The categories have no order: use a column range.' },
      { name: 'Column range', types: ['columnrange'], use: 'Each category goes from a low to a high value.', avoid: 'You have only one value for each category.' },
    ],
  },
  {
    id: 'relationship', question: 'Are these related?', topic: 'Relationship',
    intro: 'Put one measure on each axis. A pattern is a hint, not a proof that one causes the other.',
    charts: [
      { name: 'Scatter', types: ['scatter'], use: 'You have two numbers for each item and look for a pattern or for outliers.', avoid: 'One of the two is a category: use jitter.' },
      { name: 'Bubble', types: ['bubble'], use: 'A third number, never negative, can be shown by size.', avoid: 'The third number must be read exactly.' },
      { name: 'Connected scatter', types: ['path'], use: 'Two measures move together through time.', avoid: 'The path crosses itself often: use two lines.' },
      { name: 'Polygon', types: ['polygon'], use: 'You mark a zone behind a scatter, such as a comfortable range.', avoid: 'The zone is a plain band along an axis: a plot band is simpler.' },
      { name: 'Heatmap', types: ['heatmap'], use: 'Two sets of categories cross, and color shows where the value is high.', avoid: 'Exact values matter more than the pattern.' },
    ],
  },
  {
    id: 'flow', question: 'How does it flow or connect?', topic: 'Flow',
    intro: 'These show steps, links, and who belongs to whom.',
    charts: [
      { name: 'Sankey', types: ['sankey'], use: 'Amounts go from one set of places to another, such as energy or visitors.', avoid: 'The flow returns to where it began: such links are left out.' },
      { name: 'Funnel', types: ['funnel'], use: 'People or items drop out at each step of a process.', avoid: 'The steps have no fixed order.' },
      { name: 'Tree', types: ['treegraph'], use: 'You show who reports to whom, or what contains what.', avoid: 'The size of each part matters: use a treemap.' },
    ],
  },
  {
    id: 'place', question: 'Where is it?', topic: 'Place',
    intro: 'Use a map when the place itself explains something. If not, bars by region are easier to compare.',
    charts: [
      { name: 'Map', types: ['map'], use: 'Neighboring areas differ in a way that readers should see, or places need a dot.', avoid: 'Large, empty areas would draw the eye away from small, busy ones.' },
    ],
  },
];
