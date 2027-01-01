# KovaiGo pilot data

This is a simulator for three Coimbatore terminal pairs. The 22 numbers represent 44 directions and 619 simulated departures per day. Only the inner-city portions of longer routes are shown. No depot or operator has confirmed a complete fleet or a current timetable for this project. Use the demo for presentations and testing. Check actual service and fares with the operator before travelling.

## Schedule

The [Coimbatore City Municipal Corporation bus directory](https://ccmc.gov.in/index.php/createpage/bus-services) gives route context. The route numbers below link to independent public bus listings. We use published origin times where listed. On 95 and 140, reported 15–20 minute frequency windows are expanded into example departures. Timings across midnights use local dates in India. The public return schedules of through services start outside the pilot. For those buses the offset below estimates how long they take to reach Singanallur or Ukkadam on the way back. It is an assumption for this demo. Intermediate stops, stop order beyond listed main stops, leg distances, journey durations, delays, classes, vehicle IDs and the absence of weekday variation are simulation choices.

| Route and public listing | Listed departure stand | Time added to the far-end return departure |
| --- | --- | --- |
| [140](https://www.tickettogetlost.com/2024/01/07/coimbatore-town-bus-route-140-gandhipuram-to-singanallur-bus-timings/) | Gandhipuram | Both ends listed |
| [95](https://www.tickettogetlost.com/2023/10/27/coimbatore-town-bus-route-95-gandhipuram-to-singanallur-bus-timings/) | Gandhipuram | Both ends listed |
| [19C](https://www.tickettogetlost.com/2023/12/27/coimbatore-town-bus-route-19c-gandhipuram-to-karanampettai-bus-timings/) | Gandhipuram | +46 min |
| [30D](https://www.tickettogetlost.com/2024/02/24/coimbatore-town-bus-route-30d-gandhipuram-to-somanur-bus-timings/) | Gandhipuram | +55 min |
| [65A](https://www.tickettogetlost.com/2024/03/07/coimbatore-town-bus-route-65a-gandhipuram-to-sulur-bus-timings/) | Gandhipuram | +30 min |
| [69B](https://www.tickettogetlost.com/2024/03/08/coimbatore-town-bus-route-69b-gandhipuram-to-peedampalli-bus-timings/) | Gandhipuram | +31 min |
| [19D](https://www.tickettogetlost.com/2024/02/19/coimbatore-town-bus-route-19d-gandhipuram-to-appanaickenpatti-bus-timings/) | Gandhipuram | +52 min |
| [30E](https://www.tickettogetlost.com/2023/12/25/coimbatore-town-bus-route-30e-ukkadam-to-selakarachal-bus-timings/) | Ukkadam | +48 min |
| [19B](https://www.tickettogetlost.com/2023/12/26/coimbatore-town-bus-route-19b-ukkadam-to-karanampettai-bus-timings/) | Ukkadam | +46 min |
| [105](https://www.tickettogetlost.com/2023/11/26/coimbatore-town-bus-route-105-ukkadam-to-ayyan-kovil-bus-timings/) | Ukkadam | +55 min |
| [77](https://www.tickettogetlost.com/2024/01/15/coimbatore-town-bus-route-77-ukkadam-to-edayarpalayam-bus-timings/) | Ukkadam | +40 min |
| [42A](https://www.tickettogetlost.com/2024/01/02/coimbatore-town-bus-route-42a-ukkadam-to-athappagoundenpudur-bus-timings/) | Ukkadam | +26 min |
| [30](https://www.tickettogetlost.com/2023/12/24/coimbatore-town-bus-route-30-ukkadam-to-kannampalayam-bus-timings/) | Ukkadam | +32 min |
| [69A](https://www.tickettogetlost.com/2024/03/09/coimbatore-town-bus-route-69a-ukkadam-to-pappampatti-bus-timings/) | Ukkadam | +38 min |
| [77B](https://www.tickettogetlost.com/2024/01/17/coimbatore-town-bus-route-77b-ukkadam-to-chandrapuram-bus-timings/) | Ukkadam | +48 min |
| [3E](https://www.tickettogetlost.com/2023/12/07/coimbatore-town-bus-route-3e-gandhipuram-to-thirumalayampalayam-bus-timings/) | Gandhipuram | +40 min |
| [66](https://www.tickettogetlost.com/2023/12/09/coimbatore-town-bus-route-66-gandhipuram-to-pachapalayam-bus-timings/) | Gandhipuram | +50 min |
| [73](https://www.tickettogetlost.com/2024/01/04/coimbatore-town-bus-route-73-gandhipuram-to-chettipalayam-bus-timings/) | Gandhipuram | +47 min |
| [84D](https://www.tickettogetlost.com/2024/03/18/coimbatore-town-bus-route-84d-gandhipuram-to-malumichampatti-bus-timings/) | Gandhipuram | +40 min |
| [47](https://www.tickettogetlost.com/2023/12/12/coimbatore-town-bus-route-47-gandhipuram-to-seerapalayam-bus-timings/) | Gandhipuram | +43 min |
| [71](https://www.tickettogetlost.com/2024/01/05/coimbatore-town-bus-route-71-gandhipuram-to-machampalayam-bus-timings/) | Gandhipuram | +28 min |
| [84E](https://www.tickettogetlost.com/2024/03/17/coimbatore-town-bus-route-84e-gandhipuram-to-chettipalayam-bus-timings/) | Gandhipuram | +47 min |

## Ticket estimates

The [TNSTC Madurai town fare table, section 6](https://www.tnstc.in/inner_pages_2024/pdf/History-of-TNSTC-Madurai.pdf#page=7) and the [Tamil Nadu State Transport Authority 2018 annual book](https://tnsta.gov.in/moremenu/annualbook_2018_final.pdf#page=78) describe town service stages of around two kilometres. These are historical references. The independent 140 and 95 listings give end-to-end fares of ₹10, ₹15 and ₹21 for ordinary, express and deluxe on a roughly 12 km city trip.

In this simulator the selected leg lengths are summed in metres and rounded up to a two-kilometre stage. The stage table includes the ordinary, express and SLF columns. SLF is used as a proxy for deluxe in this pilot. For example, the assumed 2.6 km from Hope College to Peelamedu costs ₹6, ₹9 or ₹13. Classes are assigned for demonstration. Actual boarding stages, service categories, passes and concessions may change the amount. Replace the example tariff and estimated distances with the operator's stop-pair and service-class tariff before quoting real tickets.
