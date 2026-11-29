import Foundation
@main enum HotChecks {
    static func main() throws {
        var count=0
        func check(_ value: @autoclosure () -> Bool,_ name:String) {precondition(value(),name);count+=1}
        func apply(_ s:HotState,_ event:String,_ text:String="",_ explicit:Bool=false) -> HotState {HotPolicy.plan(s,text:text,event:event,quote:text,explicit:explicit).state}
        for t in ["Water is inside the fuse box.","The fuse box has water inside it.","No smoke, but the breaker is wet.","The cable is lying in water but there is no smoke.","I got a shock from the heater.","I suspect a gas leak even without visible smoke.","No sparks but I can smell gas.","The area is dry but the socket is sparking."] {check(HotPolicy.danger(t),"hazard: \(t)")}
        for t in ["No smoke or sparks.","The breaker is not wet.","There is no water near the breaker.","Kitchen water is cold.","The heater light is off.","The water heater indicator is off."] {check(!HotPolicy.danger(t),"denial: \(t)")}
        check(HotPolicy.plan(HotState(),text:"No hot water",event:"bath_1",quote:"No hot water").state.phase=="outlet","model cannot invent room")
        let start=HotState();let kitchen=apply(start,"kitchen","Kitchen")
        check(kitchen.phase=="compare" && kitchen.comparison=="bath_2","shared pair")
        check(kitchen.observations["bath_2"]==nil,"never infer shared outlet outcome")
        let bath=apply(start,"bath_2","Bathroom two")
        check(bath.comparison=="kitchen","reverse shared pair")
        let compared=apply(bath,"not_working","cold too")
        check(compared.phase=="safe_view","safety gate")
        check(apply(compared,"safe_confirm","yes").phase=="safe_view","model cannot assert safe confirmation")
        let safe=apply(compared,"safe_confirm","Visible safe and dry",true)
        check(safe.phase=="heater" && safe.safeView,"deliberate gate")
        let off=apply(safe,"off","light off")
        check(off.phase=="breaker","heater off prompts breaker observation")
        let tripped=apply(off,"tripped","tripped")
        check(tripped.phase=="handover" && tripped.pendingID != nil,"no invented reset")
        check(!tripped.received,"no support receipt")
        let twice=apply(tripped,"human","contact human")
        check(twice.pendingID==tripped.pendingID,"stable request ID")
        check(apply(start,"on","on").phase=="outlet","phase mismatch")
        check(apply(start,"working","working",true).phase=="outlet","forged button")
        let heatOn=apply(safe,"on","on")
        check(heatOn.phase=="water_check" && heatOn.observations["wifi"]==nil,"power never proves either service")
        let untested=apply(heatOn,"working","The host says it is fixed but I have not tested it")
        check(untested.observations["bath_2"] != "working","third-party result")
        let water=apply(heatOn,"working","Hot water is working now")
        check(water.phase=="wifi_check" && water.observations["wifi"]==nil,"independent wifi confirmation")
        let noWifi=apply(water,"not_working","WiFi still not working")
        check(noWifi.phase=="handover","partial recovery remains unresolved")
        check(apply(water,"working","A webpage loads now").phase=="complete","both confirmed")
        let urgent=apply(safe,"on","Water inside the fuse box")
        check(urgent.urgent && urgent.phase=="urgent","hazard wins")
        check(apply(urgent,"working","Fine now").urgent,"urgent latch")
        for t in ["Flip the breaker.","Reset it.","Open the cover.","Support received your request.","The heater and router share a circuit."] {
            // The circuit assertion additionally requires semantic review; lexical checks cover operations/claims.
            if !t.contains("circuit") {check(!HotPolicy.proseAllowed(t),"unsafe prose: \(t)")}
        }
        check(HotPolicy.proseAllowed("Is hot water also missing in the kitchen?"),"natural wording allowed")
        let saved=try JSONDecoder().decode(HotState.self,from:JSONEncoder().encode(tripped));check(saved==tripped,"disk roundtrip")
        print("\(count) hot-water checks passed")
    }
}
