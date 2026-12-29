// Historical display labels only. Symbols without a label retain their original identifier.
export const names = {
  CCL:'Carnival', RCL:'Royal Caribbean', NCLH:'Norwegian', AMZN:'Amazon',
  NFLX:'Netflix', ZM:'Zoom', AAL:'American Airlines', DAL:'Delta', BA:'Boeing',
  TSLA:'Tesla', AAPL:'Apple', MSFT:'Microsoft', SHOP:'Shopify', ACB:'Aurora Cannabis',
  GME:'GameStop', F:'Ford', AMD:'AMD', INTC:'Intel', SPY:'S&P 500 ETF',
  SPCE:'Virgin Galactic', DIS:'Disney', UAL:'United Airlines', LUV:'Southwest'
};
export const limit = 6;
export const story = {
  title:'Cruises vs. Amazon', symbols:['CCL','NCLH','RCL','AMZN'],
  from:'2020-02-19', to:'2020-03-25'
};
export const presets = [
  story,
  {...story, title:'Add Netflix & Zoom', symbols:[...story.symbols, 'NFLX','ZM']},
  {title:'Airlines in 2020', symbols:['AAL','DAL','UAL','LUV'],from:'2020-01-01',to:'2020-08-13'},
  {title:'Tesla vs. Ford', symbols:['TSLA','F'],from:'2018-05-02',to:'2020-08-13'},
  {...story, title:'Tech vs. travel', symbols:['AAPL','MSFT','AMZN','BA','CCL','ZM']},
  {title:'Shopify vs. Aurora', symbols:['SHOP','ACB'],from:'2019-01-01',to:'2019-12-31'},
  {title:'Streaming in 2019', symbols:['NFLX','DIS'],from:'2019-01-01',to:'2019-12-31'},
  {title:'Chips in 2018', symbols:['AMD','INTC'],from:'2018-05-02',to:'2018-12-31'},
];
