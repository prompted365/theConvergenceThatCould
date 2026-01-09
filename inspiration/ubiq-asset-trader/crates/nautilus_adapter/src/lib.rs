use serde::{Serialize,Deserialize};
    #[derive(Debug,Clone,Serialize,Deserialize)] pub struct Order{pub id:String,pub price:f64,pub qty:f64,pub side:String,pub status:String}
    #[derive(Debug,Clone,Serialize,Deserialize)] pub struct TradeTick{pub ts:i64,pub price:f64,pub qty:f64}
    pub trait Strategy{fn on_trade_tick(&mut self,t:TradeTick); fn on_start(&mut self){} fn on_stop(&mut self){} fn submit_order(&mut self,_o:Order){}}
    pub struct Trader<S:Strategy>{pub strat:S,pub running:bool} impl<S:Strategy> Trader<S>{pub fn new(strat:S)->Self{Self{strat,running:false}} pub fn start(&mut self){self.running=true; self.strat.on_start();} pub fn stop(&mut self){self.strat.on_stop(); self.running=false;} pub fn feed(&mut self,t:TradeTick){if self.running{self.strat.on_trade_tick(t)}}}
